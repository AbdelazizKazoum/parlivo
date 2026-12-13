'use strict';

const checks = typeof quickChecks === 'undefined' ? {} : quickChecks;
const dayKey = date => [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join('-');
function daysAgo(n) {
  const day = new Date();
  day.setDate(day.getDate()-n);
  return day;
}

function readWorkspace(raw) {
  const daily = {};
  for (const [day, ids] of Object.entries(raw.daily || {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Array.isArray(ids)) {
      daily[day] = [...new Set(ids.filter(id => typeof id === 'string'))];
    }
  }
  const cards = Array.isArray(raw.cards) ? raw.cards.filter(c => c && typeof c.front === 'string'
    && typeof c.back === 'string' && c.front && c.back).map(c => ({
      front:c.front, back:c.back, unit:Number.isInteger(c.unit) && units[c.unit] ? c.unit : 1,
      level:[0,1,2,3,4].includes(c.level) ? c.level : 0,
      due:Number.isFinite(c.due) && c.due >= 0 && c.due < 1e14 ? c.due : 0,
      id:typeof c.id === 'string' ? c.id : cardId()
    })) : [];
  const answers = {};
  for (const [key, answer] of Object.entries(raw.answers || {})) {
    if (/^\d+-\d+$/.test(key) && typeof answer === 'boolean') answers[key] = answer;
  }
  return {dark: raw.dark === true, home: raw.home === true, cards, daily, answers,
    goal: [3,5,10,15,20].includes(raw.goal) ? raw.goal : 5};
}

function logActivity(key) {
  const today = dayKey(new Date());
  const ids = state.daily[today] ??= [];
  if (!ids.includes(key)) {
    ids.push(key);
    if (ids.length === state.goal) notify('Daily goal reached!');
  }
}

function theme() {
  document.documentElement.classList.toggle('dark',state.dark);
  const button = $('[data-action="theme"]');
  button.setAttribute('aria-pressed',state.dark);
  button.innerHTML = icon(state.dark ? 'sun' : 'moon');
}

function home() {
  rememberPosition();
  $('video')?.pause();
  document.body.classList.remove('show-menu');
  panel.close();
  state.home = true;
  save();
  renderMenu();
  dashboard();
  window.scrollTo(0,0);
}

function stats() {
  const today = dayKey(new Date());
  const count = state.daily[today]?.length || 0;
  let offset = count ? 0 : 1, streak = 0;
  while (state.daily[dayKey(daysAgo(offset+streak))]?.length) streak++;
  const week = Array.from({length:7},(_,i) => daysAgo(6-i)).map(day => {
    const key = dayKey(day);
    const total = state.daily[key]?.length || 0;
    return `<div class="day ${today===key?'today':''}" title="${key} · ${total} activities">
      <b class="${total>=state.goal?'goal-hit':''}">${total || '–'}</b>
      ${day.toLocaleDateString('en',{weekday:'short'})}</div>`;
  }).join('');
  return `<div class="line"><h2>Daily goal</h2><button data-action="goal" class="text-btn">Edit goal</button></div>
    <div class="goal-detail"><div class="ring" style="--amount:${Math.min(100,count/state.goal*100)}%">
      <strong>${count}/${state.goal}</strong></div>
      <div><strong>${count>=state.goal?'Goal reached!':(state.goal-count)+' more to go'}</strong>
      <p>Rate an exercise, review a card or answer a quiz question.</p></div></div>
    <div class="line"><strong>Last 7 days</strong><span class="streak">${streak}-day streak</span></div>
    <div class="week">${week}</div>`;
}

function dashboard() {
  document.title = 'Dashboard · Parlivo';
  $('#crumbs').innerHTML = '<strong class="dashboard-title">Dashboard</strong>';
  const u = current(), s = record();
  const due = reviews().filter(r => r.due <= Date.now()).length;
  const cards = dueCards().length;
  const missed = quizPool().filter(q => state.answers[q.id]===false).length;
  const checked = reviews().length;
  const total = state.units.reduce((sum,unit) => sum+unit.responses.length,0);
  const started = s.position || s.watched || s.tab !== 'video' || s.responses.some(r=>r.due);
  const section = {video:'Video · '+time(s.position)+' / '+time(u.duration||0),
    course:'Lesson sheet',annex:'Annex',tasks:u.tasks?.[s.task]?.name}[s.tab];
  const quick = (action,graphic,title,subtitle) => `<button class="shortcut" data-action="${action}">
    <span class="tile">${icon(graphic,21)}</span><span>${title}<em>${subtitle}</em></span>${icon('right',17)}</button>`;
  $('#main').innerHTML = `<div class="overview">
    <div class="heading"><h1 lang="fr">Bonjour !</h1>
      <p>${new Date().toLocaleDateString('en',{weekday:'long',month:'long',day:'numeric'})}</p></div>
    <section class="hero">
      <div class="eyebrow">${label(u)} · ${section}</div>
      <h2 lang="fr">${u.title}</h2><p lang="fr">${u.topic}</p>
      <button class="primary" data-unit="${state.current}">${icon('play',16)}
        ${started?'Resume':'Start'} ${u.number?'lesson':u.tasks?'assessment':'video'}</button>
    </section>
    <div class="dashboard-grid">
      <section class="block"><h2>Practice</h2>
        ${quizPool().length ? quick('quiz','bolt','Quick quiz',missed ? missed+' to revisit · Practice by lesson' : 'By lesson or a mixed set') : ''}
        ${quick('deck','cards','Flashcards',state.cards.length ? cards+' due · '+state.cards.length+' in deck' : 'Build your vocabulary deck')}
        ${quick('review','repeat','Workbook review',due+' due · '+checked+' of '+total+' rated')}
      </section>
      <section class="block">${stats()}</section>
    </div>
    <div class="study-summary">
      ${quick('mistakes','note','Mistake notebook',mistakeList().filter(item=>item.open).length+' to revisit')}
      ${quick('analytics','chart','Learning analytics','First attempts, retries and scores')}
    </div></div>`;
}

function goal() {
  show('Daily goal',`<p>Choose how many activities to complete each day. Each exercise, question and card counts once per day.</p>
    <div class="ratings">${[3,5,10,15,20].map(n=>`<button class="${n===state.goal?'primary':''}" data-goal="${n}">${n}</button>`).join('')}</div>`);
}

function accentBar(field) {
  return `<div class="accents" aria-label="French characters">
    ${[...'àâæçéèêëîïôœùûüÿ'].map(c=>`<button type="button" data-field="${field}" data-char="${c}">${c}</button>`).join('')}</div>`;
}

function insertAccent(button) {
  const field = document.getElementById(button.field);
  field.setRangeText(button.char, field.selectionStart, field.selectionEnd, 'end');
  field.focus();
  field.dispatchEvent(new Event('input',{bubbles:true}));
}

function jumpTo(seconds) {
  const video = $('video');
  video.currentTime = Math.max(0,Math.min(current().duration,seconds));
  play();
}


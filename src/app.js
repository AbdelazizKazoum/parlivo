'use strict';

const $ = selector => document.querySelector(selector);
const units = typeof course === 'undefined' ? [] : course.units;
const resource = path => 'resources/' + path.split('/').map(encodeURIComponent).join('/');
const pageImage = file => resource('pages/' + file);
const storageKey = 'progressif2.v1';
const mobile = matchMedia('(max-width: 850px)');
const pad = value => String(value).padStart(2, '0');
const time = seconds => Math.floor(seconds / 60) + ':' + pad(Math.floor(seconds % 60));
const escapeText = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('’', "'");
const part = index => index < 13 ? 1 : index < 24 ? 2 : 3;
const label = u => u.number ? 'Lesson ' + pad(u.number) : ({intro:'Introduction',end:'Conclusion'}[u.id] || u.title);
const panel = $('#panel');
let noticeTimer;
function notify(message) {
  $('#notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('#notice').textContent = '', 3500);
}

function tabs(u) {
  return ['video','course','tasks','annex'].filter(key => u[key]);
}

// Rebuild saved data from known course IDs. Imported text is always rendered as text.
function readState(json) {
  const raw = JSON.parse(json);
  if (raw?.version !== 1 || !Array.isArray(raw.units)) throw Error('Invalid backup');
  const state = {
    ...readWorkspace(raw),
    quizHistory: loadQuizHistory(raw),
    version: 1, current: units[raw.current] ? Number(raw.current) : 1,
    speed: [0.75,1,1.25,1.5,1.75,2].includes(raw.speed) ? raw.speed : 1,
    units: units.map((u,i) => {
      const saved = raw.units[i] || {};
      return {
        note: String(saved.note ?? ''), marked: !!saved.marked,
        watched: !!saved.watched, position: Math.max(0, Math.min(u.duration || 0, Number(saved.position) || 0)),
        tab: tabs(u).includes(saved.tab) ? saved.tab : tabs(u)[0],
        task: Number.isInteger(saved.task) && u.tasks?.[saved.task] ? saved.task : 0,
        responses: (u.tasks || []).map((_,j) => {
          const r = saved.responses?.[j] || {};
          const key = exerciseKey(i,j);
          const savedWork = r.work ?? r.pendingWork;
          return {
            work: loadWork(savedWork,key),
            // Keep newer progress intact when the private answer pack is temporarily missing.
            pendingWork: key ? undefined : savedWork,
            text: String(r.text ?? ''), previous: String(r.previous ?? ''), shown: !!r.shown,
            level: Number.isInteger(r.level) && r.level >= 0 && r.level <= 4 ? r.level : 0,
            due: Number.isFinite(r.due) && r.due > 0 && r.due < 1e14 ? r.due : 0
          };
        })
      };
    })
  };
  if (!Number.isInteger(state.current)) state.current = 1;
  return state;
}
let state;
try {
  state = readState(localStorage.getItem(storageKey) || '{"version":1,"units":[],"home":true}');
} catch {
  state = readState('{"version":1,"units":[]}');
  notify('Could not open local progress. Use Settings to import a backup.');
}

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { notify('Local saving unavailable. Export a backup before closing.'); }
}
const current = () => units[state.current];
const record = () => state.units[state.current];
const response = () => record().responses[record().task];
const finished = s => s.responses.length ? s.responses.every(r => r.due) : s.watched;

function reviews() {
  return state.units.flatMap((s,i) => s.responses.map((r,j) => ({i,j,due:r.due})))
    .filter(item => item.due).sort((a,b) => a.due-b.due);
}

function updateProgress() {
  const count = units.filter((u,i) => u.number && finished(state.units[i])).length;
  $('#progress').innerHTML = `<div><strong>Course progress</strong><span>${count} / 33 lessons</span></div>
    <progress max="33" value="${count}" aria-label="Lessons complete"></progress>`;
  $('#due').textContent = reviews().filter(item => item.due <= Date.now()).length || '';
}

function renderMenu(scroll = false) {
  updateProgress();
  $('.home-link').setAttribute('aria-pressed',state.home);
  const query = normalize($('#search').value.trim());
  const rows = units.map((u,i) => {
    const s = state.units[i];
    if (!normalize([label(u),u.number,u.title,u.topic].join(' ')).includes(query)) return '';
    const active = !state.home && i === state.current;
    const status = finished(s) ? icon('check',15) : active ? icon('play',12) : '';
    const name = u.number ? u.title : label(u);
    return `<button data-unit="${i}" class="lesson ${finished(s) ? 'complete' : ''}" ${active ? 'aria-current="step"' : ''}>
      <span class="number">${u.number ? pad(u.number) : icon(u.tasks ? 'tasks':'video')}</span>
      <span class="name" title="${name}" lang="fr">${name}</span>
      ${s.marked ? icon('mark',14) : ''}<span class="status">${status}</span></button>`;
  });
  const open = [...document.querySelectorAll('#lessons details')].map(group => group.open);
  const groups = [[1,13],[13,24],[24,39]].map(([start,end],i) => {
    const body = rows.slice(start,end).join('');
    if (!body) return '';
    return `<details ${query || part(state.current) === i+1 || open[i] ? 'open' : ''}>
      <summary>Part 0${i+1} <span>Lessons ${['1–10','11–20','21–33'][i]}</span>${icon('down',16)}</summary>${body}</details>`;
  });
  $('#lessons').innerHTML = rows[0] + groups.join('') + rows.at(-1) || '<p>No lessons found.</p>';
  if (scroll) $('[aria-current]')?.scrollIntoView({block:'nearest'});
}

function rememberPosition() {
  const video = $('video');
  if (video && !video.ended && video.currentTime > 0) {
    record().position = Math.floor(video.currentTime);
    save();
  }
}

function go(index, tab, task) {
  if (!units[index]) return;
  rememberPosition();
  $('video')?.pause();
  panel.close();
  document.body.classList.remove('show-menu');
  $('#search').value = '';
  state.current = index;
  state.home = false;
  if (tab) record().tab = tab;
  if (task !== undefined) record().task = task;
  save();
  renderMenu(true);
  render();
}

function render() {
  const u = current(), s = record();
  document.title = label(u) + ' · Parlivo';
  $('#crumbs').innerHTML = `<button data-action="home" aria-label="Dashboard">${icon('home')}</button> ${icon('right',15)} <strong>Part ${pad(part(state.current))}</strong>`;
  const names = {video:'Video',course:'Lesson sheet',tasks:'Exercises',annex:'Annex'};
  const icons = {video:'video',course:'read',tasks:'tasks',annex:'attach'};
  const quizButton = checks[u.number] ? `<button data-quiz="${state.current}">${icon('bolt',16)}Quick quiz</button>` : '';
  const items = tabs(u).map(key => `<button data-tab="${key}" aria-pressed="${s.tab===key}">
    ${icon(icons[key])}${names[key]}${key==='tasks' ? '<small>'+u.tasks.length+'</small>' : ''}</button>`).join('');
  $('#main').innerHTML = `<div class="heading">
      <div class="eyebrow">${u.number || !u.tasks ? label(u) : 'Assessment'}</div>
      <div class="actions">
        <button data-action="bookmark" aria-pressed="${s.marked}" title="Bookmark in notebook" aria-label="Bookmark">${icon('mark',19)}</button>
        <button data-unit="${state.current-1}" aria-label="Previous lesson" ${state.current ? '' : 'disabled'}>${icon('left')}</button>
        <button data-unit="${state.current+1}" aria-label="Next lesson" ${state.current===units.length-1 ? 'disabled' : ''}>${icon('right')}</button>
      </div>
    </div>
    <h1 lang="fr">${u.title}</h1>
    <p class="topic" lang="fr">${u.topic}</p>
    <nav class="tabs" aria-label="Lesson sections">${items}${quizButton}</nav>
    <section id="content"></section>`;
  if (s.tab === 'tasks') renderTask();
  else if (s.tab === 'video') renderVideo();
  else renderReading();
  window.scrollTo(0,0);
}

function forward() {
  const u = current();
  if (record().tab === 'video' && u.course) return ['tab','course','Continue to lesson sheet'];
  if (u.tasks && record().tab !== 'tasks') return ['tab','tasks','Continue to exercises'];
  return units[state.current+1] ? ['unit', state.current+1, 'Continue to '+label(units[state.current+1])] : ['action','review','Review course'];
}
function footer() {
  const [attr,value,name] = forward();
  return `<div class="footer"><button data-action="note">${icon('note')} ${record().note ? 'Edit note' : 'Add a note'}</button>
    ${record().tab==='video'?'<button data-action="replay">'+icon('repeat')+' Replay 10s</button>':''}
    <button class="primary" data-${attr}="${value}">${name} ${icon('arrow')}</button></div>`;
}

function renderVideo() {
  const u = current(), s = record();
  const played = s.position;
  $('#content').innerHTML = `<div class="player">
    <video preload="metadata" playsinline src="${resource(u.video)}" aria-label="${u.title}" poster="src/paris.webp"></video>
    <div class="cover">
      <button data-action="play" class="bigplay" aria-label="Play video">${icon('play',32)}</button>
      <div class="controlbar">
        <button data-action="play" aria-label="Start playback">${icon('play',19)}</button>
        <button data-action="mute" aria-label="Mute">${icon('volume',20)}</button>
        <span>${time(played)} / ${time(u.duration)}</span>
        <input type="range" aria-label="Seek video" min="0" max="${u.duration}" value="${played}" id="seek">
        <select id="speed" aria-label="Playback speed">${[0.75,1,1.25,1.5,1.75,2].map(rate => `<option value="${rate}" ${rate===state.speed?'selected':''}>${rate}×</option>`).join('')}</select>
        <button data-action="full" aria-label="Full screen">${icon('full',20)}</button>
      </div>
    </div></div>${footer()}`;
  const v = $('video');
  v.onloadedmetadata = () => {
    v.playbackRate = state.speed;
    if (played && played < v.duration-1) v.currentTime = played;
  };
  v.onplay = () => {
    $('.cover')?.remove();
    v.controls = true;
  };
  v.onratechange = () => { if (v.isConnected) { state.speed = v.playbackRate; save(); } };
  v.ontimeupdate = () => {
    if (!v.isConnected || !v.currentTime || v.ended) return;
    if (Math.abs(v.currentTime-s.position) >= 1) {
      s.position = Math.floor(v.currentTime);
      save();
    }
  };
  v.onended = () => {
    s.watched = true;
    s.position = 0;
    save();
    renderMenu();
  };
  v.onerror = () => { if (v.isConnected) $('.player').innerHTML = `<p>Unable to play this video. <a href="${resource(u.video)}">Open the MP4</a></p>`; };
}

function pages(files, alt) {
  return files.map((file,i) => `<img src="${pageImage(file)}" alt="${alt}, page ${i+1}" data-page="${file}">`).join('');
}
function pdf(file, text) {
  const [book,page] = file.split('-');
  return `<a href="${resource(course.books[book-1])}#page=${page}" target="_blank" rel="noopener">${text} · p. ${page} ${icon('open',15)}</a>`;
}
function player(files, indexes = files.map((_,i) => i)) {
  return indexes.map(i => `<div class="audio">${icon('audio')} Audio ${i+1}
    <audio preload="none" controls src="${resource(files[i])}"></audio></div>`).join('');
}
function renderReading() {
  const u = current(), files = u[record().tab];
  $('#content').innerHTML = `${u.annex && record().tab==='annex' ? player(u.extra) : ''}
    <div class="line">${pdf(files[0],'Original PDF')}<span>Click a page to enlarge</span></div>
    <div class="paper">${pages(files,u.title)}</div>${footer()}`;
}

function renderTask() {
  const u = current(), s = record(), r = response(), task = u.tasks[s.task];
  const key = exerciseKey();
  const reviewed = s.responses.filter(item => item.due).length;
  const buttons = s.responses.map((item,j) => `<button data-task="${j}" aria-label="${u.tasks[j].name}"
    aria-pressed="${j===s.task}" class="${item.due ? (item.level ? 'learned':'retry') : ''}">${j+1}</button>`).join('');
  $('#content').innerHTML = `<div class="taskbar">${buttons}<span>${reviewed} / ${u.tasks.length} checked</span></div>
    <div class="line"><strong>${task.name}</strong>${pdf(task.prompt[0], 'Workbook')}</div>
    ${player(u.tracks, task.audio)}
    <div class="work-area ${key?'interactive':''}">
      <div class="paper">${pages(task.prompt,task.name)}</div>
      ${key ? answerSheet(key) : ''}
    </div>
    ${key ? '<details class="free-text" '+(r.text?'open':'')+'><summary>Free writing & saved drafts '+icon('down',15)+'</summary>' : ''}
    <label class="field">Your answer<textarea id="answer" lang="fr" spellcheck="false" rows="5" placeholder="Type your answers here, or work on paper…">${escapeText(r.text)}</textarea></label>
    ${accentBar('answer')}
    ${r.previous ? '<details class="previous"><summary>Previous answer'+icon('down')+'</summary><p>'+escapeText(r.previous)+'</p></details>' : ''}
    ${key?'</details>':''}
    <div class="footer"><button data-action="note">${icon('note')} Lesson notes</button>
      <button class="${key?'':'primary'}" data-action="reveal">${r.shown ? 'Hide feedback' : key ? 'Show original correction' : task.key.length ? 'Finish & show correction' : 'Finish & self-check'} ${icon('check')}</button></div>
    <section id="feedback" aria-live="polite"></section>`;
  if (r.shown) feedback();
}

function feedback() {
  const s = record(), r = response(), task = current().tasks[s.task];
  const all = finished(s);
  const [attr,value,name] = all ? forward() : ['action','advance','Next exercise'];
  $('#feedback').innerHTML = `${gradeReport()}<div class="line"><strong>${task.key.length ? 'Correction' : 'Self-check'}</strong>
    ${task.key.length ? pdf(task.key[0],'Answer book') : ''}</div>
    ${task.shared ? '<p>The book combines answers for exercises 5 and 6.</p>' : ''}
    ${task.key.length ? '<div class="paper">'+pages(task.key,'Correction')+'</div>' :
    '<p>This activity has no separate answer in the book. Check that you followed the prompt. Compare your grammar, word choice or pronunciation with the lesson examples, then note one improvement.</p>'}
    <p>${r.due ? (r.level ? 'Next review on '+new Date(r.due).toLocaleDateString() : 'Saved to Review for another try.') : 'How did you do?'}</p>
    <div class="ratings">
      <button data-action="again" aria-pressed="${!!r.due && !r.level}">${icon('repeat')} Practice again</button>
      <button data-action="got" aria-pressed="${!!r.level}">${icon('check')} Got it</button>
      ${r.due ? `<button class="primary" data-${attr}="${value}">${name} ${icon('arrow')}</button>` : ''}
    </div>${all && checks[current().number] ? '<button data-quiz="'+state.current+'">Test yourself · Quick quiz →</button>' : ''}
    ${all && current().annex ? '<button data-tab="annex">Explore the annex →</button>' : ''}`;
}

function rate(got) {
  const r = response();
  logActivity('exercise-'+state.current+'-'+record().task);
  if (!r.due || got !== !!r.level || r.due <= Date.now()) {
    r.level = got ? Math.min(4,r.level+1) : 0;
    r.due = Date.now() + [0,1,3,7,14][r.level]*86400000;
  }
  save();
  renderMenu();
  document.querySelectorAll('[data-task]').forEach((button,j) => {
    const item = record().responses[j];
    button.className = item.due ? (item.level ? 'learned' : 'retry') : '';
  });
  $('.taskbar span').textContent = record().responses.filter(item=>item.due).length+' / '+record().responses.length+' checked';
  feedback();
  $('#feedback').lastElementChild.scrollIntoView({block:'nearest'});
}

function show(title, body, wide = false) {
  document.querySelectorAll('video,audio').forEach(el=>el.pause());
  panel.classList.toggle('wide',wide);
  panel.innerHTML = `<div class="line"><h2 id="panel-title">${title}</h2><button data-action="close" aria-label="Close">${icon('close',22)}</button></div>${body}`;
  panel.showModal();
  panel.scrollTop = 0;
}
function review() {
  const queue = reviews();
  show('Review', `<p>“Practice again” puts an exercise back on your list immediately. “Got it” schedules practice in 1, 3, 7 and then 14 days. Select an exercise for a fresh attempt.</p>` +
    (queue.map(({i,j,due}) => `<button class="entry" data-review="${i}" data-index="${j}">
      <strong>${label(units[i])} · ${units[i].tasks[j].name}</strong>
      <span>${due<=Date.now() ? 'Due now' : new Date(due).toLocaleDateString()}</span></button>`).join('') ||
      '<p>Check an exercise and rate it to start your review list.</p>'));
}
function notebook() {
  const list = state.units.map((s,i) => !s.note && !s.marked ? '' :
    `<button class="entry" data-notes="${i}"><strong>${s.marked ? icon('mark',16) : ''} ${label(units[i])} · ${units[i].topic}</strong>
      <span>${escapeText(s.note)}</span></button>`).join('');
  show('Notebook',`<button class="primary" data-action="note">${icon('note')} Notes for ${label(current())}</button>
    ${list || '<p>Bookmark a lesson or add a note to see it here.</p>'}`);
}
function note() {
  const stamp = $('video') ? Math.floor($('video').currentTime) : null;
  show('Lesson notes',`<strong>${current().title}</strong>
    <p>Write a rule in your own words or collect useful phrases.</p>
    <textarea rows="10" id="note" lang="fr" placeholder="Mes notes…">${escapeText(record().note)}</textarea>
    ${accentBar('note')}
    ${stamp!==null ? '<button data-stamp="'+stamp+'">+ Timestamp '+time(stamp)+'</button><div id="moments" class="ratings"></div>' : ''}
    <div class="footer">Saved locally<button class="primary" data-action="close">Done</button></div>`);
  $('#note').focus();
  renderMoments();
}
function renderMoments() {
  if (!$('#moments')) return;
  const stamps = [...record().note.matchAll(/\[(\d{1,3}):([0-5]\d)\]/g)].map(match=>Number(match[1])*60+Number(match[2]));
  $('#moments').innerHTML = [...new Set(stamps)].filter(t=>t<current().duration)
    .map(t=>`<button data-jump="${t}">${icon('play',12)}${time(t)}</button>`).join('');
}
function library() {
  const titles = ['Le cours','Exercices, tests et examens','Les corrections','Les annexes'];
  show('Library', `<p>Français Progressif 2 · © Pierre Babon</p>
    ${course.books.map((book,i) => `<a class="entry" href="${resource(book)}" target="_blank" rel="noopener">Livre ${i+1} · ${titles[i]} ${icon('open')}</a>`).join('')}
    <h3>Audio library</h3>
    ${units.map(u => !u.tracks?.length ? '' : `<details><summary>${label(u)} · ${u.topic}${icon('down')}</summary>
      ${player(u.tracks)}${u.extra ? '<h4>Annex</h4>'+player(u.extra) : ''}</details>`).join('')}
    <a class="entry" href="${resource("Fichiers Audio/Fiche Copyright et Droits d'auteur.pdf")}" target="_blank" rel="noopener">Copyright ${icon('open')}</a>`);
}
function settings() {
  show('Settings & backup',`<p>Answers, notes, video positions and reviews stay in this browser. Export a backup before moving this folder or clearing browser data.</p>
    <button class="primary" data-action="export">Export progress</button>
    <label class="field">Restore from a backup<input id="import" type="file" accept=".json"></label>
    <p>A lesson counts as complete once you rate all its exercises. Use Review to revisit difficult ones.</p>
    <p>Press / or Ctrl + K to search lessons. Esc closes a panel. On the dashboard, choose Edit goal to set your daily target.</p>`);
}
function backup() {
  const link = document.createElement('a');
  link.download = 'French-progress-'+new Date().toISOString().slice(0,10)+'.json';
  link.href = URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),10000);
}
async function restore(file) {
  if (!file) return;
  try {
    const next = readState(await file.text());
    if (confirm('Replace current progress with this backup?')) {
      $('video')?.remove();
      state = next;
      theme();
      if (state.home) home();
      else go(state.current);
    }
  } catch { alert('Could not read this backup. Choose a progress JSON exported by this app.'); }
}

function play() {
  $('video').play().catch(() => notify('Could not play the video. Check the Videos folder.'));
}
const actions = {
  grade, retryMissed:()=>startRetry(true), retryAll:()=>startRetry(false), analytics, mistakes,
  home, deck, quiz, goal, studyCards, flip, keepCard,
  nextQuestion: () => { session.index++; question(); },
  newCard: () => editCard(),
  theme: () => { state.dark = !state.dark; theme(); save(); },
  replay: () => jumpTo($('video').currentTime-10),
  menu: () => document.body.classList.toggle(mobile.matches ? 'show-menu':'hide-menu'),
  close: () => panel.close(), review, notebook, library, settings, note, export:backup, play,
  full: () => {
    const v = $('video');
    play();
    v.requestFullscreen?.().catch(() => notify('Use the player controls for full screen.'));
  },
  mute: () => {
    const v = $('video');
    v.muted = !v.muted;
    $('[data-action="mute"]').setAttribute('aria-pressed',v.muted);
  },
  bookmark: () => {
    record().marked = !record().marked;
    $('[data-action="bookmark"]').setAttribute('aria-pressed',record().marked);
    save();
    renderMenu();
    notify(record().marked ? 'Saved in Notebook' : 'Bookmark removed');
  },
  reveal: () => {
    response().shown = !response().shown;
    save();
    renderTask();
    if (response().shown) $('#feedback').scrollIntoView({block:'start'});
    else ($('[data-part]:enabled') || $('[data-action="reveal"]')).focus();
  },
  again: () => rate(false), got: () => rate(true),
  advance: () => {
    const s = record();
    let next = s.responses.findIndex((r,i) => i>s.task && !r.due);
    if (next<0) next = s.responses.findIndex(r => !r.due);
    go(state.current,'tasks',next);
  }
};

document.addEventListener('click', event => {
  const target = event.target.closest('button, [data-page]');
  if (!target) return;
  const d = target.dataset;
  if (d.action) actions[d.action]();
  else if (d.accept) acceptAlternative(Number(d.accept));
  else if (d.filter) mistakes(d.filter);
  else if (d.redo) startQuiz(d.redo);
  else if (d.work) revisit(Number(d.work), Number(d.taskIndex), d.revisit==='true');
  else if (d.goal) { state.goal=Number(d.goal); save(); panel.close(); dashboard(); }
  else if (d.char) insertAccent(d);
  else if (d.quiz) startQuiz(d.quiz);
  else if (d.choice) answerQuiz(target);
  else if (d.edit) editCard(Number(d.edit));
  else if (d.remove && confirm('Delete this flashcard?')) { state.cards.splice(Number(d.remove),1); save(); deck(); }
  else if (d.recall) recall(d.recall==='good');
  else if (d.jump) { panel.close(); jumpTo(Number(d.jump)); }
  else if (d.stamp) insertAccent({field:'note',char:'['+time(Number(d.stamp))+'] '});
  else if (d.unit) go(Number(d.unit));
  else if (d.tab) go(state.current,d.tab);
  else if (d.task) go(state.current,'tasks',Number(d.task));
  else if (d.page) show(current().title,`<img src="${pageImage(d.page)}" alt="Enlarged page">`,true);
  else if (d.notes) { go(Number(d.notes)); if (record().note) note(); }
  else if (d.review) {
    const r = state.units[d.review].responses[d.index];
    if (r.work?.submitted) retryWork(r.work,exerciseKey(Number(d.review),Number(d.index)),false);
    if (r.shown && r.text) {
      r.previous = r.text;
      r.text = '';
    }
    r.shown = false;
    go(Number(d.review),'tasks',Number(d.index));
  }
});

document.addEventListener('input', ({target}) => {
  if (target.matches('[data-part]')) return updateDraft(target);
  switch (target.id) {
    case 'search': renderMenu(); return;
    case 'answer': response().text = target.value; break;
    case 'note': record().note = target.value; renderMoments(); break;
    case 'speed': state.speed = Number(target.value); $('video').playbackRate = state.speed; break;
    case 'seek':
      $('video').currentTime = Number(target.value);
      record().position = Number(target.value);
      $('.controlbar span').textContent = time(target.value)+' / '+time(current().duration);
      break;
    case 'import': restore(target.files[0]); return;
    default: return;
  }
  save();
});
document.addEventListener('keydown', e => {
  if (!units.length || panel.open) return;
  if (e.key === 'Escape') document.body.classList.remove('show-menu');
  if (!(e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key==='k')) || e.target.matches('input, textarea, select')) return;
  e.preventDefault();
  document.body.classList.remove('hide-menu');
  document.body.classList.toggle('show-menu',mobile.matches);
  $('#search').focus();
});
document.addEventListener('play', e => {
  document.querySelectorAll('video,audio').forEach(el => { if (el!==e.target) el.pause(); });
}, true);
window.addEventListener('pagehide', rememberPosition);
panel.addEventListener('close', () => {
  panel.querySelectorAll('audio').forEach(el => el.pause());
  if (state.home && !panel.open) dashboard();
});
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon,19));
if (units.length) {
  theme();
  renderMenu(true);
  if (state.home) dashboard();
  else render();
  setInterval(() => {
    updateProgress();
    if (state.home && !panel.open && !$('#main').contains(document.activeElement)) dashboard();
  },60000);
} else {
  document.body.innerHTML = `<main><h1>Course files missing</h1>
    <p>Extract your private course archive beside <code>index.html</code>.
    Check that <code>resources/course.js</code> exists, then reload this page.</p></main>`;
}


'use strict';

const keyBank = typeof workbookKeys === 'undefined' ? {} : workbookKeys;
function exerciseKey(i = state.current, j = record().task) {
  return keyBank[units[i].id + '.' + (j + 1)];
}

// Keep accents significant. Accept different typography, punctuation and spacing.
function cleanAnswer(value) {
  const text = value.normalize('NFC').toLocaleLowerCase('fr').trim();
  if (/^[-–—]$/.test(text)) return '-';
  return text.replaceAll('œ','oe').replaceAll('æ','ae')
    .replace(/[’‘ʼ`]/g,"'").replace(/[.,?!:;«»"…()]/g,'')
    .replace(/[-–—]/g,' ').replace(/\s*'\s*/g,"'").replace(/\s+/g,' ').trim();
}

function matchesKey(value, key) {
  const answer = cleanAnswer(value);
  return !!answer && key.split('/').some(option => cleanAnswer(option)===answer);
}

function loadWork(raw, key) {
  if (!raw || !key) return undefined;
  const size = key.answers.length;
  const valid = i => Number.isInteger(i) && i>=0 && i<size;
  const indices = values => Array.isArray(values) ? [...new Set(values.filter(valid))] : [];
  const history = [];
  for (const attempt of Array.isArray(raw.history) ? raw.history : []) {
    if (!Array.isArray(attempt?.entries)) continue;
    const entries = attempt.entries.filter(e=>Array.isArray(e) && valid(e[0]) && typeof e[1]==='string' && e[1].trim());
    if (entries.length) history.push({at: Number.isFinite(attempt.at) ? attempt.at : 0,entries});
  }
  return {
    history, draft:key.answers.map((_,i)=>String(raw.draft?.[i] ?? '')),
    subset:indices(raw.subset), accepted:indices(raw.accepted), submitted:!!raw.submitted && !!history.length
  };
}

function currentWork() {
  return response().work ??= loadWork({},exerciseKey());
}

function results(work, key) {
  const items = key.answers.map((answer,i)=>({i,answer,attempts:0,wrong:0}));
  for (const {entries,at} of work.history) {
    for (const [i,value] of entries) {
      const item = items[i];
      const match = matchesKey(value,item.answer);
      if (!item.attempts) item.first = match;
      item.attempts++;
      item.value = value;
      item.match = match;
      item.at = at;
      if (!match) {
        item.wrong++;
        item.lastWrong = value;
      }
    }
  }
  for (const item of items) item.accepted = work.accepted.includes(item.i);
  return items;
}

const itemName = (key,i) => key.labels?.[i] ?? String(i+1);
const included = (work,i) => !work.subset.length || work.subset.includes(i);
const needsWork = item => item.attempts && !item.match && !item.accepted;

function fieldControl(key,work,i) {
  const value = work.draft[i];
  const id = 'part-'+i;
  const common = `id="${id}" data-part="${i}" lang="fr" ${work.submitted ? 'disabled' : ''}`;
  if (key.options) return `<select ${common}><option value="">—</option>
    ${key.options.map(opt=>`<option ${opt===value?'selected':''}>${escapeText(opt)}</option>`).join('')}</select>`;
  if (key.model || key.answers[i].length>65) {
    return `<textarea rows="${key.answers[i].length>230 ? 7:2}" spellcheck="false" ${common}>${escapeText(value)}</textarea>`;
  }
  return `<input type="text" autocomplete="off" spellcheck="false" ${common} value="${escapeText(value).replaceAll('"','&quot;')}">`;
}

function answerSheet(key) {
  const work = currentWork();
  const active = key.answers.map((_,i)=>i).filter(i=>included(work,i));
  const fields = active.map(i=>`<label class="part"><span>${escapeText(itemName(key,i))}</span>
    ${fieldControl(key,work,i)}</label>`).join('');
  const count = active.filter(i=>work.draft[i].trim()).length;
  return `<section class="sheet">
    <div class="sheet-title"><strong>${key.model?'Model comparison':'Answer sheet'}</strong>
      <small id="answer-count">${count} / ${active.length} filled</small></div>
    <p>${escapeText(key.hint)}${key.model?' Other wordings may be valid.':''}</p>
    ${!work.submitted && !key.options ? accentBar('part-'+active[0]) : ''}
    <div class="parts ${key.options?'options':''} ${key.options?.some(s=>s.length>7)?'long-options':''}">${fields}</div>
    <div class="work-controls">
    ${work.submitted ? '<button data-action="retryAll">'+icon('repeat')+' Start again</button>' :
      `<button class="primary" data-action="grade">${icon('check')}${key.model?'Compare answers':'Check answers'}</button>`}
    <span id="grade-tip" role="status"></span></div></section>`;
}

function updateDraft(input) {
  const work = currentWork();
  work.draft[Number(input.dataset.part)] = input.value;
  const active = work.draft.filter((_,i)=>included(work,i));
  $('#answer-count').textContent = active.filter(s=>s.trim()).length+' / '+active.length+' filled';
  $('#grade-tip').textContent = '';
  save();
}

function grade() {
  const key = exerciseKey(), work = currentWork();
  if (work.submitted) return;
  const entries = [];
  for (let i=0;i<key.answers.length;i++) {
    if (!included(work,i)) continue;
    if (!work.draft[i].trim()) {
      $('#grade-tip').textContent = 'Complete each field or use the original correction below.';
      $('#part-'+i).focus();
      return;
    }
    entries.push([i,work.draft[i].trim()]);
  }
  work.accepted = work.accepted.filter(i=>!included(work,i));
  work.history.push({at:Date.now(),entries});
  work.submitted = true;
  response().shown = true;
  logActivity('exercise-'+state.current+'-'+record().task);
  save();
  renderTask();
  $('#feedback').scrollIntoView({block:'start'});
}

function retryWork(work,key,missesOnly) {
  const subset = missesOnly ? results(work,key).filter(needsWork).map(item=>item.i) : [];
  work.subset = subset;
  work.submitted = false;
  work.draft = key.answers.map(()=>'');
}

function startRetry(missesOnly) {
  retryWork(currentWork(),exerciseKey(),missesOnly);
  response().shown = false;
  save();
  renderTask();
  $('.work-area').scrollIntoView({block:'start'});
}

function gradeReport() {
  const key = exerciseKey(), work = response().work;
  if (!key || !work?.submitted) return '';
  const rows = results(work,key).filter(item=>item.attempts);
  const pending = rows.filter(needsWork);
  const matches = rows.filter(item=>item.match).length;
  return `<section class="report"><div class="sheet-title">
    <strong>${matches} / ${rows.length} ${key.model?'match the model':'correct'}</strong>
    ${pending.length ? `<button class="primary" data-action="retryMissed">${icon('repeat')} Retry ${pending.length}</button>`
    : '<button data-action="retryAll">Practice again</button>'}</div>
    <p>${key.model?'Different wording can be valid. Compare with the book before deciding.':'Accents count. Capitalization and punctuation are ignored.'} Rate this exercise below the correction to update your review schedule.</p>
    ${rows.map(item=>`<div class="result ${needsWork(item)?'miss':'hit'}">
      <b>${escapeText(itemName(key,item.i))}</b>
      <div><strong>${item.match?'Matched':item.accepted?'Self-accepted':key.model?'Compare':'Check this answer'}</strong>
        <div lang="fr">${escapeText(item.value)}</div>
        ${item.match?'':`<div class="expected" lang="fr">${icon('arrow',15)} ${escapeText(item.answer.split('/').join(' / '))}</div>
        <button data-accept="${item.i}" class="text-btn">${item.accepted?'Undo acceptance':'Accept my alternative'}</button>`}</div>
    </div>`).join('')}</section>`;
}

function acceptAlternative(i) {
  const work = currentWork();
  if (work.accepted.includes(i)) work.accepted = work.accepted.filter(n=>n!==i);
  else work.accepted.push(i);
  save();
  feedback();
  $('[data-accept="'+i+'"]')?.focus({preventScroll:true});
}

document.addEventListener('focusin', event=>{
  if (!event.target.matches('[data-part]')) return;
  document.querySelectorAll('.sheet [data-char]').forEach(btn=>btn.dataset.field=event.target.id);
});
document.addEventListener('keydown', e=>{
  if (e.key==='Enter' && e.target.matches('input[data-part]')) {
    e.preventDefault();
    const fields = Array.from(document.querySelectorAll('[data-part]'));
    (fields[fields.indexOf(e.target)+1] || $('[data-action="grade"]')).focus();
  }
});


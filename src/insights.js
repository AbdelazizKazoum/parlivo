'use strict';

// Quiz choices are binary. Keep earlier incorrect answers even after a successful retry.
function loadQuizHistory(raw) {
  const history = {};
  for (const q of quizPool()) {
    const attempts = raw.quizHistory?.[q.id];
    if (Array.isArray(attempts)) history[q.id] = attempts.filter(value=>typeof value==='boolean');
    if (!history[q.id]?.length && typeof raw.answers?.[q.id]==='boolean') history[q.id]=[raw.answers[q.id]];
  }
  return history;
}

function workbookRows() {
  return state.units.flatMap((s,i)=>s.responses.flatMap((r,j)=>{
    const key = exerciseKey(i,j);
    if (!key || !r.work?.history.length) return [];
    return results(r.work,key).filter(row=>row.attempts).map(row=>({...row,unit:i,task:j,key}));
  }));
}

function mistakeList() {
  const rows = workbookRows().filter(row=>row.wrong).map(row=>({
    unit:row.unit, task:row.task, part:row.i,
    title:units[row.unit].tasks[row.task].name+' · '+itemName(row.key,row.i),
    wrong:row.lastWrong, key:row.answer, open:!!needsWork(row),
    attempts:row.attempts, misses:row.wrong,
    kind:row.accepted?'Self-accepted':row.key.model?'Model comparison':'Workbook'
  }));
  for (const q of quizPool()) {
    const history = state.quizHistory[q.id] || [];
    const misses = history.filter(v=>!v).length;
    if (misses) rows.push({unit:q.unit, quiz:q.id, title:q.prompt, key:q.answer, wrong:q.other,
      open:!state.answers[q.id], attempts:history.length, misses, kind:'Quick quiz'});
  }
  return rows;
}

function mistakes(filter='open') {
  const list = mistakeList();
  const active = list.filter(row=>row.open).length;
  const personal = state.units.flatMap((s,i)=>s.responses.flatMap((r,j)=>
    r.due && !r.level ? [{unit:i,task:j,kind:'Marked for practice',title:units[i].tasks[j].name,
      wrong:r.text, key:'',open:true}] : []));
  const selection = filter==='personal' ? personal : list.filter(row=>row.open===(filter==='open'));
  const choices = [['open','To revisit',active],['resolved','Resolved',list.length-active],['personal','Self-rated',personal.length]];
  show('Mistake notebook',`<div class="filters">${choices.map(([id,name,count])=>
    `<button data-filter="${id}" aria-pressed="${id===filter}">${name} · ${count}</button>`).join('')}</div>
    <p>${filter==='personal'?'Exercises you marked “Practice again” are kept here separately.':
    'Open a record to compare answers or retry from memory. A successful retry moves it to Resolved.'}</p>
    ${selection.map(row=>`<div class="mistake">
      <small>${label(units[row.unit])} · ${row.kind}</small>
      <h3>${escapeText(row.title)}</h3>
      <p>${units[row.unit].topic}</p>
      <div class="sheet-title">
        <span>${row.attempts ? row.misses+' missed in '+row.attempts+' attempts' : 'Self-review'}</span>
        <button ${row.quiz ? 'data-redo="'+row.quiz+'"' : 'data-work="'+row.unit+'" data-task-index="'+row.task+'" data-revisit="'+(row.open && filter!=='personal')+'"'}>${icon('repeat',16)} ${row.quiz?'Retry question':filter==='open'?'Retry missed fields':'Open exercise'}</button>
      </div>
      ${row.wrong || row.key ? `<details><summary>Compare answers ${icon('down',15)}</summary>
        <p>Your response</p><div lang="fr">${escapeText(row.wrong)}</div>
        ${row.key ? '<p>Reference answer</p><div lang="fr">'+escapeText(row.key)+'</div>' : ''}</details>` : ''}
    </div>`).join('') || '<p>No entries here yet.</p>'}`);
}

function revisit(unit,task,missed) {
  const r = state.units[unit].responses[task];
  if (missed && r.work?.submitted) {
    retryWork(r.work,exerciseKey(unit,task),true);
    r.shown=false;
  }
  go(unit,'tasks',task);
}

function percent(hits,total) {
  return total ? Math.round(hits/total*100)+'%' : '—';
}

function activityBreakdown(scored) {
  const groups = [
    ['Listening', row=>units[row.unit].tasks[row.task].audio.length>0],
    ['Without audio', row=>!units[row.unit].tasks[row.task].audio.length],
    ['Multiple choice', row=>!!row.key.options],
    ['Typed answers', row=>!row.key.options]
  ];
  const rows = groups.map(([title,select])=>{
    const group = scored.filter(select);
    if (!group.length) return '';
    const first = group.filter(item=>item.first).length;
    const latest = group.filter(item=>item.match).length;
    return `<tr><th scope="row">${title}</th><td>${group.length}</td>
      <td>${percent(first,group.length)}</td><td>${percent(latest,group.length)}</td></tr>`;
  }).join('');
  return rows ? `<table class="accuracy"><caption>Accuracy by audio use and answer format</caption>
    <thead><tr><th scope="col">Type</th><th scope="col">Fields</th><th scope="col">First</th><th scope="col">Latest</th></tr></thead>
    <tbody>${rows}</tbody></table>` : '';
}

function analytics() {
  const rows = workbookRows();
  const scored = rows.filter(row=>!row.key.model && !row.accepted);
  const quizzes = quizPool().filter(q=>q.id in state.answers);
  const latest = scored.filter(row=>row.match).length;
  const first = scored.filter(row=>row.first).length;
  const recovered = scored.filter(row=>row.wrong && row.match).length;
  const quizHits = quizzes.filter(q=>state.answers[q.id]).length;
  const activity = Array.from({length:7},(_,i)=>state.daily[dayKey(daysAgo(i))]?.length||0);
  const metric = (name,value,caption)=>`<div><span>${name}</span><strong>${value}</strong><span>${caption}</span></div>`;
  const breakdown = units.map((u,i)=>{
    const entries = scored.filter(row=>row.unit===i);
    const count = entries.filter(row=>row.match).length;
    const rated = state.units[i].responses.filter(r=>r.due).length;
    const retry = entries.find(row=>!row.match);
    if (!rated && !entries.length) return '';
    return `<button class="entry" data-work="${i}" data-task-index="${retry?.task ?? state.units[i].task}" data-revisit="${!!retry}">
      <strong>${label(u)} · ${u.topic}</strong>
      <span>${rated} / ${u.tasks.length} rated</span>
      ${entries.length ? `<progress max="${entries.length}" value="${count}" aria-label="Latest matches"></progress>
        <span>${count} / ${entries.length} correct · ${percent(count,entries.length)}</span>` : ''}
      ${retry ? '<small>Practice misses</small>' : ''}</button>`;
  }).join('');
  show('Learning analytics',`<div class="metrics">
    ${metric('First attempt',percent(first,scored.length),first+' / '+scored.length+' fields')}
    ${metric('Latest accuracy',percent(latest,scored.length),latest+' / '+scored.length+' fields')}
    ${metric('Recovered',recovered,'Corrected on retry')}
    ${metric('Quick quiz',percent(quizHits,quizzes.length),quizHits+' / '+quizzes.length+' questions')}
    ${metric('Last 7 days',activity.reduce((sum,n)=>n+sum,0),'Distinct daily activities')}
    ${metric('Days active',activity.filter(Boolean).length+' / 7','Last seven days')}
    </div>
    <p>Workbook accuracy compares the first and latest answers for each graded field. It excludes model comparisons, self-accepted answers and self-ratings. Quiz scores use the latest answer per question.</p>
    ${activityBreakdown(scored)}
    <button class="primary" data-action="mistakes">Mistake notebook ${icon('arrow')}</button>
    <h3>Workbook by lesson</h3>
    ${breakdown || '<p>Check or rate your first workbook activity to see the breakdown.</p>'}`);
}


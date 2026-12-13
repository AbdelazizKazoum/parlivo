'use strict';

function quizPool() {
  return units.flatMap((unit,i) => (checks[unit.number] || []).map(([prompt,answer,other,why],j) =>
    ({id:unit.number+'-'+j,unit:i,prompt,answer,other,why})));
}

function shuffled(items) {
  const result = items.slice();
  for (let i=result.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [result[i],result[j]] = [result[j],result[i]];
  }
  return result;
}

let session;
function quiz() {
  const pool = quizPool();
  const latest = pool.filter(q=>q.id in state.answers);
  const wrong = latest.filter(q=>!state.answers[q.id]);
  show('Quick quiz',`<p>Latest results · ${latest.length-wrong.length} correct out of ${latest.length} attempted. These extra questions are separate from workbook progress.</p>
    <div class="ratings"><button class="primary" data-quiz="mixed">Mix 5 questions</button>
    ${wrong.length ? `<button data-quiz="retry">Retry missed (${wrong.length})</button>` : ''}</div>
    ${units.map((u,i)=>{
      if (!checks[u.number]) return '';
      const score = latest.filter(q=>q.unit===i);
      return `<button class="entry" data-quiz="${i}"><span>${pad(u.number)} · ${u.topic}</span>
        <small>${score.length ? score.filter(q=>state.answers[q.id]).length+'/'+checks[u.number].length+' correct' : 'Start'}</small></button>`;
    }).join('')}`);
}

function startQuiz(mode) {
  const pool = quizPool();
  const list = mode==='mixed' ? shuffled(pool).slice(0,5)
    : pool.filter(q=>mode==='retry' ? state.answers[q.id]===false : q.id===mode || q.unit===Number(mode));
  session = {list,index:0,score:0};
  question();
}

function question() {
  const {list,index,score} = session;
  const q = list[index];
  if (!q) {
    show('Quiz complete',`<h3>${score} / ${list.length} correct</h3>
      <p>${score===list.length?'Every answer was correct.':'Review the questions you missed while they’re fresh.'}</p>
      <div class="ratings">${score<list.length?'<button data-quiz="retry">Retry missed</button>':''}
      <button data-action="quiz">All quizzes</button><button class="primary" data-action="close">Done</button></div>`);
    return;
  }
  session.locked = false;
  show(label(units[q.unit])+' · '+(index+1)+' / '+list.length,`
    <p>${units[q.unit].topic}</p>
    <h3 class="challenge">${q.prompt}</h3>
    ${shuffled([q.answer,q.other]).map((choice,i) => `<button class="choice" data-choice="${choice===q.answer}">
      <small>${i?'B':'A'}</small> ${choice}</button>`).join('')}
    <div id="explain" aria-live="polite"></div>`);
  $('.choice').focus({preventScroll:true});
}

function answerQuiz(button) {
  if (session.locked) return;
  session.locked = true;
  const q = session.list[session.index];
  const correct = button.dataset.choice==='true';
  state.answers[q.id] = correct;
  (state.quizHistory[q.id] ??= []).push(correct);
  if (correct) session.score++;
  logActivity('quiz-'+q.id);
  save();
  panel.querySelectorAll('.choice').forEach(el=>el.disabled=true);
  button.classList.add(correct?'right':'wrong');
  $('[data-choice=true]').classList.add('right');
  $('#explain').innerHTML = `<p><strong>${correct?'Correct!':'Answer · '+q.answer}</strong> ${q.why}</p>
    <div class="ratings"><button data-action="keepCard">${icon('cards')} Save card</button>
      <button data-action="nextQuestion" class="primary">${session.index+1===session.list.length?'Finish':'Next'} ${icon('arrow')}</button></div>`;
  $('[data-action=nextQuestion]').focus();
}

const dueCards = () => state.cards.filter(card=>card.due<=Date.now()).sort((a,b)=>a.due-b.due);
function deck() {
  const count = dueCards().length;
  show('Flashcards',`<div class="ratings">
    <button class="primary" data-action="studyCards" ${count?'':'disabled'}>Review due (${count})</button>
    <button data-action="newCard">${icon('plus')} New card</button></div>
    <p>Try to recall the answer first. Each successful review increases the interval up to 14 days.</p>
    ${state.cards.map((c,i)=>`<button class="entry" data-edit="${i}">
      <strong lang="fr">${escapeText(c.front)}</strong><span>${label(units[c.unit])} · ${c.due<=Date.now()?'Due now':new Date(c.due).toLocaleDateString()}</span></button>`).join('') ||
      '<p>Save a question during a quiz or add a word and its meaning here.</p>'}`);
}

function editCard(index) {
  const c = state.cards[index];
  show(c?'Edit flashcard':'New flashcard',`
    <form id="cardForm">
      <p>${label(units[c?.unit ?? state.current])}</p>
      <label class="field">Word or question<textarea id="front" lang="fr" rows="2" required>${escapeText(c?.front)}</textarea></label>
      ${accentBar('front')}
      <label class="field">Meaning or answer<textarea id="back" rows="3" required>${escapeText(c?.back)}</textarea></label>
      <div class="ratings">
        ${c?'<button type="button" data-remove="'+index+'">Delete</button>':''}
        <button type="button" data-action="deck">Cancel</button><button class="primary" type="submit">Save card</button></div>
    </form>`);
  $('#front').focus();
  $('#cardForm').onsubmit = event => {
    event.preventDefault();
    const front = $('#front').value.trim(), back = $('#back').value.trim();
    if (!front || !back) return;
    if (c) Object.assign(c,{front,back});
    else addCard(front,back,state.current);
    save();
    deck();
  };
}

function cardId() {
  return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}

function addCard(front,back,unit) {
  if (state.cards.some(c => c.front===front && c.back===back)) return false;
  state.cards.push({front,back,unit,id:cardId(),level:0,due:0});
  save();
  return true;
}

function keepCard() {
  const q = session.list[session.index];
  const added = addCard(q.prompt,q.answer+' — '+q.why,q.unit);
  const btn = $('[data-action=keepCard]');
  btn.textContent = added?'Card saved':'Already saved';
  btn.disabled = true;
}

let round;
function studyCards() {
  round = dueCards();
  flash();
}
function flash() {
  const card = round[0];
  if (!card) {
    show('Session complete',`<p>${dueCards().length ? 'Some cards are ready for another try.' : 'All caught up for now.'}</p>
      <button class="primary" data-action="deck">Back to flashcards</button>`);
    return;
  }
  show(round.length+' remaining',`<p>${label(units[card.unit])} · ${units[card.unit].topic}</p>
    <div class="flip"><h3 class="challenge">${escapeText(card.front)}</h3></div>
    <button class="primary" data-action="flip">Show answer</button>`);
  $('[data-action=flip]').focus();
}
function flip() {
  $('[data-action=flip]').remove();
  $('.flip').insertAdjacentHTML('beforeend',`<p>${escapeText(round[0].back)}</p>
    <div class="ratings"><button data-recall="again">Again</button>
    <button class="primary" data-recall="good">Got it · ${[1,3,7,14,14][round[0].level]}d</button></div>`);
}

function recall(good) {
  const card = round.shift();
  card.level = good ? Math.min(card.level+1,4) : 0;
  card.due = Date.now()+[0,1,3,7,14][card.level]*86400000;
  logActivity('card-'+card.id);
  save();
  flash();
}


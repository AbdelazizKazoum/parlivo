const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const context = vm.createContext({document: {addEventListener() {}}});
vm.runInContext(read('src/workbook.js'), context);
const {matchesKey, loadWork, results, retryWork} = context;
const needsWork = vm.runInContext('needsWork',context);

test('French accents, contractions, alternative spellings and punctuation', () => {
  assert.ok(matchesKey('  J’ai écrit !', "j'ai écrit"));
  assert.ok(matchesKey('cœur', 'coeur'));
  assert.ok(matchesKey('êtes parties','êtes parti/êtes parties'));
  assert.ok(matchesKey('E\u0301cole','école'));
  assert.ok(!matchesKey('a','à'));
  assert.ok(!matchesKey('a été','été'));
  assert.ok(!matchesKey('', '-'));
  assert.ok(matchesKey('—','-'));
});

test('a targeted retry preserves first results and counts a recovered error only once', () => {
  const key = {answers:['a','b','c']};
  const work = loadWork({history:[{at:10,entries:[[0,'A'],[1,'a'],[2,'d']]}],accepted:[2]}, key);
  retryWork(work,key,true);
  assert.deepEqual(Array.from(work.subset),[1]);
  work.history.push({at:15,entries:[[1,'B']]});
  const rows = results(loadWork(JSON.parse(JSON.stringify(work)),key),key);
  assert.equal(rows[0].attempts,1);
  assert.equal(rows[1].wrong,1);
  assert.equal(rows[1].attempts,2);
  assert.equal(rows[1].first,false);
  assert.equal(rows[1].match,true);
  assert.equal(rows[1].lastWrong,'a');
  assert.equal(rows[2].accepted,true);
  assert.equal(rows.filter(needsWork).length,0);
});

test('legacy and malformed progress does not create scores', () => {
  const key = {answers:['bonjour']};
  assert.equal(loadWork(undefined,key),undefined);
  const work = loadWork({history:[null,{entries:[[4,'test'],[-1,'x'],[0,'  ']]}],submitted:true},key);
  assert.equal(work.submitted,false);
  assert.equal(results(work,key)[0].attempts,0);
});

const hasKeys = fs.existsSync(path.join(root,'resources/workbook.js'));
test('private answer sheet keys match the installed catalog', {skip:!hasKeys}, () => {
  const catalog = vm.runInNewContext(read('resources/course.js')+'\ncourse');
  const bank = vm.runInNewContext(read('resources/workbook.js')+'\nworkbookKeys');
  for (const [id,key] of Object.entries(bank)) {
    const [unit,number] = id.split('.');
    const task = catalog.units.find(u=>u.id===unit)?.tasks?.[Number(number)-1];
    assert.ok(task?.key.length,id);
    assert.ok(key.answers.length,id);
    if (key.labels) assert.equal(key.labels.length,key.answers.length,id);
    for (const answer of key.answers) {
      if (key.options) assert.ok(key.options.includes(answer),id);
      for (const form of answer.split('/')) assert.ok(matchesKey(form,answer),id);
    }
  }
});


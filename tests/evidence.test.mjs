import { test } from 'node:test';
import assert from 'node:assert/strict';
import { references, checkEvidence, confirmedUnits } from '../plugin/evidence.mjs';
import sample from '../sample/holly-house.json' with {type:'json'};

test('a gift ID or unique name token anchors the suggestion; substring guesses do not', () => {
  assert.deepEqual(references(sample.gifts,'G010 is out; g03 is back. Lost the camera.'),['G02','G03']);
  assert.deepEqual(references(sample.gifts,'The SET is out.'),[]);
  assert.deepEqual(references(sample.gifts,'We lost a telescope.'),['G01']);
  assert.throws(() => checkEvidence(sample.gifts,'Telescope is cancelled.', {lost:['G09'],back:[]}),/not clearly/);
  assert.throws(() => checkEvidence(sample.gifts,'Lost the kite. Paint set is back.',{lost:['G05'],back:['G03','G09']}),/G09/);
});

test('shared product names require a unit identifier', () => {
  const catalog = [{id:'PA-1',name:'Red puzzle'},{id:'PA-2',name:'Red puzzle'}];
  assert.deepEqual(references(catalog,'Red puzzle is out, sorry.'),[]);
  assert.deepEqual(references(catalog,'Red puzzle (pa-1): missing.'),['PA-1']);
});

test('conditional wording requires confirmation rather than proposing a stock change', () => {
  assert.throws(()=>checkEvidence(sample.gifts, 'The telescope might not arrive.', {lost:['G01'],back:[]}), /conditional/);
  assert.throws(()=>checkEvidence(sample.gifts, 'The puzzle is confirmed.', {lost:[],back:[]}), /No stock changes/);
});

test('confirmed units cannot be withdrawn but a confirmed return remains valid',()=>{
  for (const [text,bad,good] of [
    ['G01 is cancelled, G03 is still coming.','G03','G01'],
    ['The kite is on the way. The paint set is not available.','G05','G03'],
    ['The soccer ball fell through, but the ukulele is on schedule.','G04','G10'],
    ['G03 confirmed; G02 has been withdrawn.','G03','G02']
  ]) {
    assert.throws(()=>checkEvidence(sample.gifts,text,{lost:[bad,good],back:[]}),/explicitly confirmed/);
    checkEvidence(sample.gifts,text,{lost:[good],back:[]});
  }
  checkEvidence(sample.gifts,'G03 is confirmed back in stock.',{lost:[],back:['G03']});
  for (const text of ['G02 is not confirmed.', 'G02 is not on schedule.', 'G02 is confirmed missing.',
    'Confirmed cancellation of G02.', 'G02 confirmed delayed.', 'G02 will not arrive as planned.']) {
    assert.deepEqual([...confirmedUnits(sample.gifts,text)],[],text);
  }
  assert.deepEqual([...confirmedUnits(sample.gifts,'G02 is not cancelled.')],['G02']);
});

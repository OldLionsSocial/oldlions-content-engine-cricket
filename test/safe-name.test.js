import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRosterCsv } from '../src/roster.js';
import { safeName } from '../src/templates/shared.js';

const SAM = '55555555-5555-4555-8555-555555555555';
const ALEX_A = '11111111-1111-4111-8111-111111111111';
const ALEX_B = '22222222-2222-4222-8222-222222222222';

const csv = [
  'Name in photo files,Other spellings in file names,Team,Squad,Role,Ops player ID,Band,Junior,Photo consent,Consent ref,CricClubs player ID,Display name,Disambiguator',
  `Alex Rivers,A Rivers,1st XI,Seniors,bat,${ALEX_A},senior,false,true,ref-a,CC1,Alex Rivers,`,
  `Alex Rivers,Alexander Rivers,2nd XI,Seniors,bowl,${ALEX_B},senior,false,false,,CC2,Alex R.,2nds`,
  `Sam Kruger,,U11,Juniors,bat,${SAM},junior,true,false,,,Sam K.,`,
  `Sam Kruger,,U13,Juniors,bat,${SAM},junior,true,false,,,Sam K.,`,
].join('\n');

const roster = parseRosterCsv(csv);

test('event junior flag shortens to first name and surname initial', () => {
  assert.equal(safeName({ id: 'new', name: 'Sam Kruger', junior: true }, null), 'Sam K.');
});

test('roster Junior flag shortens even when the event omits junior', () => {
  assert.equal(safeName({ id: SAM, name: 'Sam Kruger', junior: false }, roster), 'Sam K.');
});

test('Display name is used when it is set', () => {
  assert.equal(safeName({ id: ALEX_B, name: 'Alexander Rivers' }, roster), 'Alex R.');
  assert.equal(safeName({ id: ALEX_A, name: 'Alexander Rivers' }, roster), 'Alex Rivers');
});

test('the same name with different ids stays two people', () => {
  assert.equal(roster.byId.size, 3);
  assert.notEqual(roster.byId.get(ALEX_A).id, roster.byId.get(ALEX_B).id);
  assert.equal(roster.names.has('alex rivers'), false);
  assert.equal(roster.ambiguous.some((a) => a.name === 'alex rivers' && a.ids.length === 2), true);
  assert.equal(safeName({ id: ALEX_A, name: 'Alex Rivers' }, roster), 'Alex Rivers');
  assert.equal(safeName({ id: ALEX_B, name: 'Alex Rivers' }, roster), 'Alex R.');
  assert.equal(roster.byId.get(SAM).junior, true);
});

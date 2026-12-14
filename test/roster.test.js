import assert from 'node:assert/strict';
import test from 'node:test';
import { loadRoster, lookupName, parseRosterCsv } from '../src/roster.js';

const header = 'Name in photo files,Other spellings in file names,Team,Squad,Role,Ops player ID,Band,Junior,Photo consent,Consent ref,CricClubs player ID,Display name,Disambiguator';

test('prefers the ops CSV download over a sheet export', async () => {
  const calls = [];
  const csv = `${header}\nRiley Quinn,,1st XI,Seniors,bat,22222222-2222-4222-8222-222222222222,senior,false,true,ref-1,CC9,Riley Quinn,`;
  const roster = await loadRoster(
    { rosterCsvFileId: 'csv-file', rosterSheetId: 'sheet-file' },
    {
      configured: () => true,
      download: async (id) => { calls.push(['download', id]); return Buffer.from(csv); },
      exportFile: async (id) => { calls.push(['export', id]); return Buffer.from(''); },
    },
  );
  assert.deepEqual(calls, [['download', 'csv-file']]);
  assert.equal(roster.byId.get('22222222-2222-4222-8222-222222222222').displayName, 'Riley Quinn');
  assert.equal(roster.byId.get('22222222-2222-4222-8222-222222222222').photoConsent, true);
});

test('skips a shared photo-file name and keeps both ids', () => {
  const csv = [
    header,
    'Alex Rivers,,1st XI,Seniors,bat,11111111-1111-4111-8111-111111111111,senior,false,true,ref-a,,Alex Rivers,',
    'Alex Rivers,,2nd XI,Seniors,bowl,22222222-2222-4222-8222-222222222222,senior,false,false,,,Alex R.,2nds',
  ].join('\n');
  const roster = parseRosterCsv(csv);
  assert.equal(lookupName(roster, 'Alex Rivers').ambiguous, true);
  assert.equal(lookupName(roster, 'Alex Rivers 2nds').id, '22222222-2222-4222-8222-222222222222');
});

test('missing Drive credentials do not throw', async () => {
  const logs = [];
  const roster = await loadRoster(
    { rosterCsvFileId: 'csv-file' },
    { configured: () => false, download: async () => { throw new Error('should not download'); } },
    (line) => logs.push(line),
  );
  assert.equal(roster.byId.size, 0);
  assert.match(logs.join('\n'), /credentials are not set/i);
  assert.doesNotMatch(logs.join('\n'), /csv-file/);
});

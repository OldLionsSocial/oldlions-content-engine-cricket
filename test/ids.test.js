import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { tagsIn, studioPlayerId } from '../src/ids.js';

const club = JSON.parse(fs.readFileSync(new URL('../config/club.json', import.meta.url), 'utf8'));
const pattern = club.photoLibrary.playerIdPattern;
const uuid = '22222222-2222-4222-8222-222222222222';
const other = '33333333-3333-4333-8333-333333333333';

test('tag regex keeps a hyphenated UUID as one id and still finds legacy ids', () => {
  const found = tagsIn(`notes ${uuid} P103 ${other} bat`, pattern);
  assert.deepEqual(found, [uuid, 'P103', other]);
  assert.deepEqual(tagsIn(`${uuid}`, pattern), [uuid]);
});

test('studio filename regex accepts PLAYERID_pose with a UUID and with P103', () => {
  assert.deepEqual(studioPlayerId(`${uuid}_bat.jpg`, pattern), { playerId: uuid, pose: 'bat' });
  assert.deepEqual(studioPlayerId('P103_celebrate.png', pattern), { playerId: 'P103', pose: 'celebrate' });
  assert.equal(studioPlayerId('not-a-player_bat.jpg', pattern), null);
});

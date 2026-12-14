import assert from 'node:assert/strict';
import test from 'node:test';
import { EVENT_SCHEMA, validateEvent } from '../src/validate.js';

const base = {
  schema: EVENT_SCHEMA,
  event: 'team.selected',
  date: '2026-12-06',
  team: { id: 't-u11', name: 'U11', band: 'junior' },
  band: 'junior',
};

test('schema is required', () => {
  const missing = validateEvent({ ...base, schema: undefined, players: [{ id: 'p', name: 'Sam Kruger', junior: true }] });
  assert.ok(missing.errors.some((e) => e.includes(EVENT_SCHEMA)));
  const wrong = validateEvent({ ...base, schema: 'old-lions-comms-pack/v1', players: [{ id: 'p', name: 'Sam Kruger', junior: true }] });
  assert.ok(wrong.errors.some((e) => e.includes(EVENT_SCHEMA)));
});

test('a junior-band event fails when a player is missing junior: true, without printing the surname', () => {
  const result = validateEvent({ ...base, players: [{ id: 'p', name: 'Sam Kruger', junior: false, photoConsent: false }] });
  assert.ok(result.errors.some((e) => e.includes('Sam K.') && e.includes('junior: true')));
  assert.equal(result.errors.join(' ').includes('Kruger'), false);
});

test('a junior with photoConsent true and no consentRef fails', () => {
  const result = validateEvent({
    ...base,
    players: [{ id: 'p', name: 'Sam Kruger', junior: true, photoConsent: true }],
  });
  assert.ok(result.errors.some((e) => e.includes('consentRef') && e.includes('Sam K.')));
  assert.equal(result.errors.join(' ').includes('Kruger'), false);
});

test('unknown fields warn and do not fail', () => {
  const result = validateEvent({
    ...base,
    extraNote: 'ignore me',
    players: [{ id: 'p', name: 'Sam Kruger', junior: true, photoConsent: false }],
  });
  assert.equal(result.errors.length, 0);
  assert.ok(result.warnings.some((w) => w.includes('extraNote')));
});

test('milestone.games requires a games count from the event', () => {
  const result = validateEvent({
    schema: EVENT_SCHEMA,
    event: 'milestone.games',
    date: '2026-12-06',
    team: { id: 't', name: '1st XI' },
    playerId: '22222222-2222-4222-8222-222222222222',
    name: 'Riley Quinn',
  });
  assert.ok(result.errors.some((e) => e.includes('games')));
});

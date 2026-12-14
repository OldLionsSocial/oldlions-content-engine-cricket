import assert from 'node:assert/strict';
import test from 'node:test';
import { milestoneFacts } from '../src/facts.js';
import { milestoneCard } from '../src/templates/milestone.js';
import { themeNameFor } from '../src/theme.js';

const colours = {
  ground: '#FFCB05', panel: '#043673', gold: '#ED1B24', chalk: '#043673',
  muted: '#4A4A2A', loss: '#021B3D', deep: '#E0A800', _name: 'yellow',
};
const club = {
  name: 'Old Lions Cricket Club',
  shortName: 'Old Lions',
  colours,
  timezone: 'Africa/Johannesburg',
  handles: {},
  roster: null,
};
const ev = {
  schema: 'oldlions-engine-event/v1',
  event: 'milestone.games',
  date: '2026-12-06',
  team: { id: 't', name: 'U11' },
  playerId: '55555555-5555-4555-8555-555555555555',
  name: 'Sam Kruger',
  junior: true,
  games: 75,
  note: 'blazer',
};
const milestone = {
  playerId: ev.playerId,
  name: ev.name,
  junior: true,
  word: '75 games',
  games: 75,
  note: 'blazer',
};

test('games milestone card is the yellow milestone and shows 75 games', () => {
  assert.equal(themeNameFor('milestone', club, ev), 'yellow');
  const html = milestoneCard(ev, club, { width: 1080, height: 1350 }, {}, milestone, 'Sam Kruger');
  assert.match(html, /75 GAMES/);
  assert.match(html, />75</);
  assert.match(html, /Sam K\./);
  assert.equal(html.includes('Kruger'), false);
  assert.match(html, /blazer/);
});

test('games milestone facts include the note and the safe name', () => {
  const facts = milestoneFacts(ev, club, milestone, 'Sam Kruger').join('\n');
  assert.match(facts, /Sam K\./);
  assert.match(facts, /75 games/);
  assert.match(facts, /blazer/);
  assert.equal(facts.includes('Kruger'), false);
});

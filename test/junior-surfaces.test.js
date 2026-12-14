import assert from 'node:assert/strict';
import test from 'node:test';
import { factSheet, interactiveFacts, weeklyFacts } from '../src/facts.js';
import { newsletterFacts } from '../src/newsletter.js';
import { guessCard, leaderboardCard, potwCard } from '../src/templates/interactive.js';
import { playingXiCard } from '../src/templates/playing-xi.js';
import { weekendResultsCard } from '../src/templates/weekly.js';

const colours = {
  ground: '#ED1B24', panel: '#043673', gold: '#FFCB05', chalk: '#FFFFFF',
  muted: '#FFD9DB', loss: '#021B3D', deep: '#B5121A', _name: 'red',
};
const club = {
  name: 'Old Lions Cricket Club',
  shortName: 'Old Lions',
  colours,
  timezone: 'Africa/Johannesburg',
  handles: { instagram: '@example' },
  roster: {
    byId: new Map([[
      '55555555-5555-4555-8555-555555555555',
      { id: '55555555-5555-4555-8555-555555555555', junior: true, displayName: 'Sam K.', photoName: 'Sam Kruger' },
    ]]),
  },
};
const sam = {
  id: '55555555-5555-4555-8555-555555555555',
  playerId: '55555555-5555-4555-8555-555555555555',
  name: 'Sam Kruger',
  junior: false,
  photoConsent: false,
  battingOrder: 1,
  captain: true,
};
const size = { width: 1080, height: 1350 };

function noSurname(text) {
  assert.equal(String(text).includes('Kruger'), false, 'full surname reached a surface');
  assert.match(String(text), /Sam K\./);
}

test('playing XI, results and weekend lists use safeName', () => {
  const ev = {
    date: '2026-12-06', startTime: '08:30', team: { name: 'U11' }, opponent: { name: 'Riverside Juniors' },
    venue: { name: 'Practice Nets' }, players: [sam],
    result: { outcome: 'won', margin: '2 wickets' },
    batting: [{ playerId: sam.id, name: 'Sam Kruger', runs: 12, balls: 20, fours: 1, sixes: 0, notOut: false }],
    bowling: [],
  };
  noSurname(playingXiCard(ev, club, size, {}));
  noSurname(factSheet(ev, club, 'playing-xi').join('\n'));
  noSurname(factSheet(ev, club, 'result').join('\n'));
  const weekend = {
    title: 'This weekend',
    results: [{ team: 'U11', opponent: 'Riverside Juniors', outcome: 'won', margin: '2 wickets', ourScore: '80/4', theirScore: '79/8', players: [sam] }],
  };
  noSurname(weeklyFacts(weekend, club, 'weekend-results').join('\n'));
  noSurname(weekendResultsCard(weekend, club, size, {}, weekend.results, ''));
});

test('potw, leaderboard, guess reveal and newsletter milestones use safeName', () => {
  const potw = { title: 'This week', candidates: [{ ...sam, playerId: sam.id, line: 'Sam Kruger scored 12' }] };
  noSurname(potwCard(potw, club, size, {}));
  noSurname(interactiveFacts('potw', potw, club).join('\n'));
  const board = { metric: 'Runs', rows: [{ ...sam, playerId: sam.id, value: 12 }] };
  noSurname(leaderboardCard(board, club, size, {}));
  noSurname(interactiveFacts('leaderboard', board, club).join('\n'));
  const reveal = { playerId: sam.id, name: 'Sam Kruger', junior: false };
  noSurname(guessCard(reveal, club, size, {}, true));
  noSurname(interactiveFacts('guess-reveal', reveal, club).join('\n'));
  const news = { title: 'Week', milestones: [{ playerId: sam.id, name: 'Sam Kruger', text: 'Sam Kruger made 12' }] };
  noSurname(newsletterFacts(news, club).join('\n'));
});

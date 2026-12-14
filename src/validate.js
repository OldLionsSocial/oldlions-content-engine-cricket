// Checks an event before a pack is built. Failures throw from the build; unknown fields only warn.
import { safeName } from './templates/shared.js';

export const EVENT_SCHEMA = 'oldlions-engine-event/v1';

const EVENTS = [
  'fixture.created', 'fixture.updated', 'team.selected', 'scorecard.imported',
  'fixtures.weekly', 'results.weekly', 'predict.open', 'potw.vote',
  'guess.player', 'guess.reveal', 'leaderboard', 'quiz', 'quiz.answer',
  'newsletter.weekly', 'milestone.games',
];

const COMMON = new Set([
  'event', 'schema', 'matchId', 'competition', 'round', 'format', 'team', 'opponent',
  'homeAway', 'date', 'startTime', 'venue', 'brand', 'sponsor', 'outputs', 'band',
]);

const EXTRA = {
  'team.selected': ['players'],
  'scorecard.imported': ['result', 'innings', 'batting', 'bowling', 'topPerformerId', 'players'],
  'fixtures.weekly': ['title', 'fixtures'],
  'results.weekly': ['title', 'results'],
  'predict.open': ['prize', 'question', 'players'],
  'potw.vote': ['title', 'candidates'],
  'guess.player': ['playerId', 'photoConsent', 'consentRef', 'clue', 'name', 'junior', 'preferredName'],
  'guess.reveal': ['playerId', 'photoConsent', 'consentRef', 'clue', 'name', 'junior', 'preferredName'],
  leaderboard: ['season', 'metric', 'subtitle', 'rows', 'footnote', 'title'],
  quiz: ['question', 'options', 'answer', 'explanation', 'law', 'title'],
  'quiz.answer': ['question', 'options', 'answer', 'explanation', 'law', 'title'],
  'newsletter.weekly': ['title', 'results', 'fixtures', 'milestones', 'news', 'events', 'classifieds'],
  'milestone.games': ['playerId', 'name', 'games', 'note', 'junior', 'preferredName', 'photoConsent', 'consentRef'],
};

const PERSON = new Set([
  'id', 'playerId', 'name', 'preferredName', 'role', 'battingOrder', 'captain', 'wicketKeeper',
  'junior', 'photoConsent', 'photoUrl', 'consentRef', 'team', 'line', 'value', 'text',
]);

function people(ev) {
  const out = [];
  for (const p of ev.players || []) out.push(p);
  for (const p of ev.batting || []) out.push({ ...p, id: p.playerId || p.id });
  for (const p of ev.bowling || []) out.push({ ...p, id: p.playerId || p.id });
  for (const p of ev.candidates || []) out.push({ ...p, id: p.playerId || p.id });
  for (const p of ev.rows || []) if (p.playerId || p.junior != null || p.name) out.push({ ...p, id: p.playerId || p.id });
  for (const p of ev.milestones || []) out.push({ ...p, id: p.playerId || p.id });
  if (ev.playerId || ev.name) out.push({ id: ev.playerId, name: ev.name, junior: ev.junior, preferredName: ev.preferredName, photoConsent: ev.photoConsent, consentRef: ev.consentRef });
  return out.filter((p) => p && (p.id || p.name));
}

function shown(person) {
  return safeName({ ...person, junior: true }, null) || person.id || 'a player';
}

export function validateEvent(ev, roster) {
  const errors = [];
  const warnings = [];
  if (!ev || typeof ev !== 'object') return { errors: ['Event must be a JSON object.'], warnings };
  if (ev.schema !== EVENT_SCHEMA) {
    errors.push(`Event schema must be "${EVENT_SCHEMA}".`);
  }
  if (!EVENTS.includes(ev.event)) {
    errors.push(`Unknown event "${ev.event || ''}".`);
  }
  const allowed = new Set([...COMMON, ...(EXTRA[ev.event] || [])]);
  for (const key of Object.keys(ev)) {
    if (!allowed.has(key)) warnings.push(`Unknown field "${key}" on ${ev.event || 'event'}; ignored.`);
  }
  for (const group of ['players', 'batting', 'bowling', 'candidates', 'rows', 'milestones']) {
    for (const row of ev[group] || []) {
      if (!row || typeof row !== 'object') continue;
      for (const key of Object.keys(row)) {
        if (!PERSON.has(key) && !['runs', 'balls', 'fours', 'sixes', 'notOut', 'overs', 'maidens', 'wickets'].includes(key)) {
          warnings.push(`Unknown field "${key}" on a ${group} row; ignored.`);
        }
      }
    }
  }

  const juniorBand = String(ev.band || ev.team?.band || '').trim().toLowerCase() === 'junior';
  if (juniorBand) {
    const flagged = new Set((ev.players || []).filter((p) => p.junior === true).map((p) => p.id));
    const list = [
      ...(ev.players || []),
      ...(ev.batting || []).map((p) => ({ ...p, id: p.playerId || p.id })),
      ...(ev.bowling || []).map((p) => ({ ...p, id: p.playerId || p.id })),
      ...(ev.candidates || []).map((p) => ({ ...p, id: p.playerId || p.id })),
    ];
    const seenIds = new Set();
    for (const p of (list.length ? list : people(ev))) {
      const id = p.id || p.playerId || '';
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      if (p.junior === true || flagged.has(id)) continue;
      errors.push(`Junior-band event: ${shown(p)} (${id || 'no id'}) is missing junior: true.`);
    }
  }

  const seen = new Set();
  for (const p of people(ev)) {
    const id = p.id || p.playerId || '';
    const key = `${id}:${p.name || ''}:${p.photoConsent}:${p.consentRef}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rec = roster?.byId?.get?.(id);
    const junior = p.junior === true || rec?.junior === true || juniorBand;
    if (junior && p.photoConsent === true && !String(p.consentRef || '').trim()) {
      errors.push(`Junior ${shown(p)} (${id || 'no id'}) has photoConsent true without a consentRef.`);
    }
  }

  if (ev.event === 'milestone.games') {
    if (!ev.playerId) errors.push('milestone.games needs a playerId.');
    if (!ev.name) errors.push('milestone.games needs a name.');
    if (!ev.date) errors.push('milestone.games needs a date.');
    if (!Number.isFinite(Number(ev.games)) || Number(ev.games) <= 0) errors.push('milestone.games needs a games count from the event.');
    if (!ev.team?.name) errors.push('milestone.games needs a team.');
  }
  return { errors, warnings };
}

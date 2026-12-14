// A photo is used only when photoConsent is true on the event and, if the roster
// knows the player, on the roster as well. Juniors also need a consent ref.
import { isJunior } from './templates/shared.js';

function record(roster, id) {
  if (!roster || id == null || id === '') return null;
  if (typeof roster.get === 'function') return roster.get(id) || null;
  if (roster.byId && typeof roster.byId.get === 'function') return roster.byId.get(id) || null;
  return null;
}

export function photoAllowed(player, roster) {
  if (!player || player.photoConsent !== true) return false;
  const id = player.id || player.playerId;
  const rec = record(roster, id);
  if (rec && rec.photoConsent !== true) return false;
  if (isJunior(player, roster)) {
    const ref = String(player.consentRef || rec?.consentRef || '').trim();
    if (!ref) return false;
  }
  return true;
}

export { record as rosterRecord };

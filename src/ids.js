// Player and fixture IDs from the ops app are UUIDs. Older packs still use ids such as P103.
// The pattern is a regex body (no anchors). Callers wrap it so hyphenated UUIDs stay one id.

export const LEGACY_PLAYER_ID = 'P\\d+';
export const UUID_ID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
export const PLAYER_ID_PATTERN = `${LEGACY_PLAYER_ID}|${UUID_ID}`;

const POSES = ['headshot', 'halfbody', 'bat', 'bowl', 'keep', 'celebrate', 'field'];

// Always one group, even if club.json already wraps the pattern.
export function playerIdBody(pattern = PLAYER_ID_PATTERN) {
  return `(?:${pattern})`;
}

export function playerIdExact(pattern = PLAYER_ID_PATTERN) {
  return new RegExp(`^${playerIdBody(pattern)}$`, 'i');
}

// Ids in a filename or Drive description. Hyphens belong to the UUID; they are not separators.
export function tagsIn(text, pattern = PLAYER_ID_PATTERN) {
  const re = new RegExp(`(?:^|[^A-Za-z0-9])(${playerIdBody(pattern)})(?![A-Za-z0-9])`, 'g');
  return [...new Set([...String(text || '').matchAll(re)].map((m) => m[1]))];
}

// Studio files are PLAYERID_pose.jpg. The id may be a legacy id or a hyphenated UUID.
export function studioPlayerId(filename, pattern = PLAYER_ID_PATTERN) {
  const m = String(filename || '').match(new RegExp(`^([A-Za-z0-9-]+)_(${POSES.join('|')})\\d*\\.`, 'i'));
  if (!m || !playerIdExact(pattern).test(m[1])) return null;
  return { playerId: m[1], pose: m[2].toLowerCase() };
}

export function isPlayerId(value, pattern = PLAYER_ID_PATTERN) {
  return playerIdExact(pattern).test(String(value || '').trim());
}

// Ops roster CSV. Rows are keyed by Ops player ID. A shared name is never merged.

export const ROSTER_HEADERS = {
  photoName: /name in photo/i,
  spellings: /other spellings/i,
  id: /^ops player id$/i,
  band: /^band$/i,
  junior: /^junior$/i,
  photoConsent: /^photo consent$/i,
  consentRef: /^consent ref$/i,
  cricClubsId: /^cricclubs player id$/i,
  displayName: /^display name$/i,
  disambiguator: /^disambiguator$/i,
};

const normName = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

export function nameFromFile(filename) {
  return normName(String(filename || '').replace(/\.[^.]+$/, '').replace(/\(\d+\)|[_-]?\d+\s*$/g, ''));
}

function flag(value) {
  const s = String(value ?? '').trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === '1';
}

export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim()));
}

function colIndex(head, re) {
  return head.findIndex((h) => re.test(String(h || '').trim()));
}

export function emptyRoster() {
  return { byId: new Map(), names: new Map(), ambiguous: [], warnings: [] };
}

// One record per Ops player ID. Photo-file names that point at two ids are left out of `names`.
export function parseRosterCsv(text) {
  const roster = emptyRoster();
  const rows = parseCsv(text);
  if (!rows.length) {
    roster.warnings.push('Roster CSV is empty.');
    return roster;
  }
  const head = rows[0].map((h) => String(h || '').trim());
  const idx = Object.fromEntries(Object.entries(ROSTER_HEADERS).map(([key, re]) => [key, colIndex(head, re)]));
  if (idx.id < 0) {
    roster.warnings.push('Roster CSV has no "Ops player ID" column.');
    return roster;
  }
  if (idx.photoName < 0) roster.warnings.push('Roster CSV has no "Name in photo files" column.');

  const claims = new Map();
  const claim = (label, id) => {
    const key = normName(label);
    if (!key || !id) return;
    if (!claims.has(key)) claims.set(key, new Set());
    claims.get(key).add(id);
  };

  for (const r of rows.slice(1)) {
    const id = String(r[idx.id] || '').trim();
    const photoName = idx.photoName >= 0 ? String(r[idx.photoName] || '').trim() : '';
    if (!id) {
      if (photoName) roster.warnings.push(`Roster row for "${photoName}" has no Ops player ID.`);
      continue;
    }
    const spellings = idx.spellings >= 0 ? String(r[idx.spellings] || '').split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [];
    const disambiguator = idx.disambiguator >= 0 ? String(r[idx.disambiguator] || '').trim() : '';
    const displayName = idx.displayName >= 0 ? String(r[idx.displayName] || '').trim() : '';
    const row = {
      id,
      photoName,
      spellings,
      disambiguator,
      displayName,
      band: idx.band >= 0 ? String(r[idx.band] || '').trim().toLowerCase() : '',
      junior: idx.junior >= 0 && flag(r[idx.junior]),
      photoConsent: idx.photoConsent >= 0 && flag(r[idx.photoConsent]),
      consentRef: idx.consentRef >= 0 ? String(r[idx.consentRef] || '').trim() : '',
      cricClubsId: idx.cricClubsId >= 0 ? String(r[idx.cricClubsId] || '').trim() : '',
    };
    const prev = roster.byId.get(id);
    if (!prev) {
      roster.byId.set(id, { ...row, spellings: [...spellings] });
    } else {
      prev.spellings = [...new Set([...prev.spellings, ...spellings])];
      if (!prev.photoName && photoName) prev.photoName = photoName;
      if (!prev.displayName && displayName) prev.displayName = displayName;
      else if (displayName && prev.displayName && displayName !== prev.displayName) {
        roster.warnings.push(`Ops player ID ${id} has more than one Display name; kept "${prev.displayName}".`);
      }
      if (!prev.disambiguator && disambiguator) prev.disambiguator = disambiguator;
      prev.junior = prev.junior || row.junior;
      // Consent stays true only when every row for this person says true.
      prev.photoConsent = prev.photoConsent && row.photoConsent;
      if (!prev.consentRef && row.consentRef) prev.consentRef = row.consentRef;
      if (!prev.cricClubsId && row.cricClubsId) prev.cricClubsId = row.cricClubsId;
      if (!prev.band && row.band) prev.band = row.band;
    }
  }

  for (const player of roster.byId.values()) {
    claim(player.photoName, player.id);
    for (const spelling of player.spellings) claim(spelling, player.id);
    // A disambiguator can name a file when the bare name belongs to two people.
    if (player.disambiguator && player.photoName) claim(`${player.photoName} ${player.disambiguator}`, player.id);
  }
  for (const [key, ids] of claims) {
    if (ids.size > 1) roster.ambiguous.push({ name: key, ids: [...ids] });
    else roster.names.set(key, [...ids][0]);
  }
  return roster;
}

// Download the ops CSV when rosterCsvFileId is set; otherwise export the sheet.
// Never throws: a missing credential or a Drive error leaves an empty roster.
export async function loadRoster(lib = {}, drive = {}, log = () => {}) {
  const csvId = String(lib.rosterCsvFileId || '').trim();
  const sheetId = String(lib.rosterSheetId || '').trim();
  if (!csvId && !sheetId) return emptyRoster();
  if (!drive.configured?.()) {
    log('  ⚠ Roster not loaded: Google Drive credentials are not set.');
    return emptyRoster();
  }
  try {
    const buf = csvId
      ? await drive.download(csvId)
      : await drive.exportFile(sheetId, 'text/csv');
    return parseRosterCsv(Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf));
  } catch {
    log('  ⚠ Roster not loaded: Drive read failed.');
    return emptyRoster();
  }
}

export function lookupName(roster, rawName) {
  const key = normName(rawName);
  if (!key || !roster) return { id: null, ambiguous: false };
  const hit = (roster.ambiguous || []).find((a) => a.name === key);
  if (hit) return { id: null, ambiguous: true, ids: hit.ids };
  return { id: roster.names?.get(key) || null, ambiguous: false };
}

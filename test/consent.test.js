import assert from 'node:assert/strict';
import test from 'node:test';
import { photoAllowed } from '../src/consent.js';

const id = '55555555-5555-4555-8555-555555555555';
const roster = {
  byId: new Map([[id, { id, junior: true, photoConsent: false, consentRef: '', displayName: 'Sam K.' }]]),
};

test('a photo needs photoConsent true', () => {
  assert.equal(photoAllowed({ id: 'p', name: 'Riley Quinn', photoConsent: false }, null), false);
  assert.equal(photoAllowed({ id: 'p', name: 'Riley Quinn', photoConsent: true }, null), true);
});

test('roster photoConsent false blocks a photo the event would allow', () => {
  assert.equal(photoAllowed({ id, name: 'Sam Kruger', junior: true, photoConsent: true, consentRef: 'ref-1' }, roster), false);
});

test('a junior photo also needs a consent ref', () => {
  assert.equal(photoAllowed({ id: 'p', name: 'Sam Kruger', junior: true, photoConsent: true }, null), false);
  assert.equal(photoAllowed({ id: 'p', name: 'Sam Kruger', junior: true, photoConsent: true, consentRef: 'ref-1' }, null), true);
});

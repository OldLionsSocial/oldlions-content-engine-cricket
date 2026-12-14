import assert from 'node:assert/strict';
import test from 'node:test';
import { RECEIPT_NAME, writeEngineReceipt } from '../src/receipt.js';

const receipt = {
  packId: '2026-12-06-u11-milestone-games',
  kind: 'milestone',
  reviewUrl: 'https://example.test/packs/2026-12-06-u11-milestone-games/',
  warnings: ['Sam K.: no photo used.'],
  builtAt: '2026-12-14T01:00:00.000Z',
};

test('writes engine-receipt.json under the match folder', async () => {
  const written = [];
  const drive = {
    configured: () => true,
    ensureFolder: async (parent, name) => `folder:${parent}/${name}`,
    readJson: async () => null,
    writeJson: async (parent, name, data) => { written.push({ parent, name, data }); },
  };
  const result = await writeEngineReceipt(drive, {
    folderId: 'content-folder',
    matchKey: '66666666-6666-4666-8666-666666666666',
    receipt,
    log: () => {},
  });
  assert.equal(result.skipped, false);
  assert.equal(written.length, 1);
  assert.equal(written[0].name, RECEIPT_NAME);
  assert.equal(written[0].parent, 'folder:content-folder/66666666-6666-4666-8666-666666666666');
  const pack = written[0].data.packs[0];
  assert.equal(pack.packId, receipt.packId);
  assert.equal(pack.kind, receipt.kind);
  assert.equal(pack.reviewUrl, receipt.reviewUrl);
  assert.deepEqual(pack.warnings, receipt.warnings);
  assert.equal(pack.builtAt, receipt.builtAt);
});

test('a second pack is added without dropping the first', async () => {
  let stored = null;
  const drive = {
    configured: () => true,
    ensureFolder: async () => 'folder-1',
    readJson: async () => stored,
    writeJson: async (_parent, _name, data) => { stored = data; },
  };
  await writeEngineReceipt(drive, { folderId: 'content', matchKey: '2026-12-06', receipt, log: () => {} });
  await writeEngineReceipt(drive, {
    folderId: 'content',
    matchKey: '2026-12-06',
    receipt: { ...receipt, packId: 'other-pack', kind: 'playing-xi' },
    log: () => {},
  });
  assert.deepEqual(stored.packs.map((p) => p.packId), [receipt.packId, 'other-pack']);
});

test('missing credentials skip the receipt and do not print the review link', async () => {
  const logs = [];
  let writes = 0;
  const result = await writeEngineReceipt({
    configured: () => false,
    writeJson: async () => { writes += 1; },
  }, {
    folderId: 'content',
    matchKey: '2026-12-06',
    receipt,
    log: (line) => logs.push(line),
  });
  assert.equal(result.skipped, true);
  assert.equal(result.reason, 'no-credentials');
  assert.equal(writes, 0);
  const text = logs.join('\n');
  assert.match(text, /skipped/i);
  assert.equal(text.includes(receipt.reviewUrl), false);
  assert.equal(text.includes('GOOGLE'), false);
});

test('a Drive failure does not throw or print the response', async () => {
  const logs = [];
  const result = await writeEngineReceipt({
    configured: () => true,
    ensureFolder: async () => { throw new Error('Drive GET failed (403): secret-file-body player roster'); },
    readJson: async () => null,
    writeJson: async () => {},
  }, { folderId: 'content', matchKey: '2026-12-06', receipt, log: (line) => logs.push(line) });
  assert.equal(result.skipped, true);
  assert.equal(result.reason, 'drive-error');
  assert.equal(logs.join('\n').includes('secret-file-body'), false);
  assert.equal(logs.join('\n').includes(receipt.reviewUrl), false);
});

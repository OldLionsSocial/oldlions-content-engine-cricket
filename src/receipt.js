// One engine-receipt.json per match (or per date) in the Drive Content folder.
// The review link stays in Drive. It is not written into the repo and not printed.

export const RECEIPT_SCHEMA = 'oldlions-engine-receipt/v1';
export const RECEIPT_NAME = 'engine-receipt.json';

export function receiptFolderName(matchKey) {
  const raw = String(matchKey || '').trim() || 'undated';
  const cleaned = raw.replace(/[\\/]/g, '-').replace(/^\.+$/, 'undated').slice(0, 180);
  return cleaned || 'undated';
}

function packEntry(receipt) {
  return {
    packId: receipt.packId,
    kind: receipt.kind,
    reviewUrl: receipt.reviewUrl,
    warnings: Array.isArray(receipt.warnings) ? receipt.warnings : [],
    builtAt: receipt.builtAt,
  };
}

export async function writeEngineReceipt(drive, { folderId, matchKey, receipt, log = console.log } = {}) {
  const skip = (reason) => ({ skipped: true, reason });
  if (!drive?.configured?.()) {
    log('  ⚠ Engine receipt skipped: Google Drive credentials are not set.');
    return skip('no-credentials');
  }
  const root = String(folderId || '').trim();
  if (!root) {
    log('  ⚠ Engine receipt skipped: contentFolderId is not set.');
    return skip('no-folder');
  }
  try {
    const folder = await drive.ensureFolder(root, receiptFolderName(matchKey));
    let current = null;
    try { current = await drive.readJson(folder, RECEIPT_NAME); } catch { current = null; }
    const prev = Array.isArray(current?.packs) ? current.packs : [];
    const next = packEntry(receipt);
    const packs = [...prev.filter((p) => p && p.packId !== next.packId), next];
    await drive.writeJson(folder, RECEIPT_NAME, {
      schema: RECEIPT_SCHEMA,
      matchKey: receiptFolderName(matchKey),
      packs,
    });
    log(`  Engine receipt written (${next.kind}).`);
    return { skipped: false, folder, packs };
  } catch {
    log('  ⚠ Engine receipt skipped: Drive write failed.');
    return skip('drive-error');
  }
}

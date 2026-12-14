import { listAssignmentDrafts } from './assignmentDrafts';
import { listChargeDrafts } from './chargeDrafts';
import { listItemDrafts } from './itemDrafts';
import { listParticipantDrafts } from './participantDrafts';
import { listPendingUploads } from './pendingUploads';

/**
 * Mengumpulkan tagihan yang masih memiliki perubahan lokal yang belum
 * tersinkron, termasuk antrean unggahan dan draf edit.
 */
export async function getUnsyncedBillIds(): Promise<Set<string>> {
  const loaders = [
    listPendingUploads,
    listItemDrafts,
    listChargeDrafts,
    listParticipantDrafts,
    listAssignmentDrafts,
  ];

  const results = await Promise.allSettled(loaders.map((load) => load()));
  const ids = new Set<string>();

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const draft of result.value) {
      const record = draft as { billId?: unknown };
      if (typeof record.billId === 'string') ids.add(record.billId);
    }
  }

  return ids;
}

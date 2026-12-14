import { ReceiptServiceError } from './bills';
import { requireSupabase } from './supabase';

export type ItemAssignmentState = {
  itemId: string;
  participantIds: string[];
};

type ItemAssignmentRow = {
  id: string;
  item_assignments: Array<{ participant_id: string }> | null;
};

export async function getItemAssignments(
  billId: string,
): Promise<Record<string, string[]>> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bill_items')
    .select('id, item_assignments(participant_id)')
    .eq('bill_id', billId)
    .order('position', { ascending: true });

  if (error) {
    throw new ReceiptServiceError(
      'ASSIGNMENTS_LOAD_FAILED',
      500,
      `Penugasan item gagal dimuat. ${error.message}`,
    );
  }

  const assignments: Record<string, string[]> = {};
  for (const row of (data ?? []) as ItemAssignmentRow[]) {
    const ids = Array.isArray(row.item_assignments)
      ? row.item_assignments.map((assignment) => assignment.participant_id)
      : [];
    assignments[row.id] = ids;
  }
  return assignments;
}

export async function syncItemAssignments(
  billId: string,
  assignments: ItemAssignmentState[],
): Promise<number> {
  const seenItems = new Set<string>();
  const payload: Array<{ item_id: string; participant_ids: string[] }> = [];

  for (const assignment of assignments) {
    if (seenItems.has(assignment.itemId)) {
      throw new ReceiptServiceError(
        'ASSIGNMENTS_DUPLICATE_ITEM',
        422,
        'Item yang sama muncul lebih dari sekali.',
      );
    }
    seenItems.add(assignment.itemId);

    const participantIds = [...new Set(assignment.participantIds)];
    if (participantIds.length > 20) {
      throw new ReceiptServiceError(
        'ASSIGNMENTS_LIMIT',
        422,
        'Satu item maksimal ditugaskan ke 20 peserta.',
      );
    }

    if (participantIds.length > 0) {
      payload.push({
        item_id: assignment.itemId,
        participant_ids: participantIds,
      });
    }
  }

  const client = requireSupabase();
  const { data, error } = await client.rpc('sync_item_assignments', {
    p_bill_id: billId,
    p_assignments: payload,
  });

  if (error) {
    const missingFunction =
      error.code === 'PGRST202' || /could not find the function/i.test(error.message);
    throw new ReceiptServiceError(
      'ASSIGNMENTS_SAVE_FAILED',
      500,
      missingFunction
        ? 'Layanan penugasan belum siap. Jalankan migrasi 0005 lalu coba lagi.'
        : `Penugasan item gagal disimpan. ${error.message}`,
    );
  }

  return typeof data === 'number' ? data : 0;
}

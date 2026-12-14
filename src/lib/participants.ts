import { ReceiptServiceError } from './bills';
import { requireSupabase } from './supabase';
import type { Participant } from './types';

export type ParticipantInput = {
  id?: string;
  name: string;
};

type ParticipantRow = {
  id: string;
  bill_id: string;
  name: string;
  position: number;
};

function normalizeName(value: string): string {
  return value.trim().slice(0, 40);
}

export async function getParticipants(billId: string): Promise<Participant[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('participants')
    .select('id, bill_id, name, position')
    .eq('bill_id', billId)
    .order('position', { ascending: true });

  if (error) {
    throw new ReceiptServiceError(
      'PARTICIPANTS_LOAD_FAILED',
      500,
      `Daftar peserta gagal dimuat. ${error.message}`,
    );
  }

  return ((data ?? []) as ParticipantRow[]).map((row) => ({
    id: row.id,
    billId: row.bill_id,
    name: row.name,
    position: row.position,
  }));
}

export async function getParticipantDirectory(): Promise<Record<string, string[]>> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('participants')
    .select('bill_id, name')
    .order('position', { ascending: true });

  if (error) {
    throw new ReceiptServiceError(
      'PARTICIPANT_DIRECTORY_FAILED',
      500,
      `Daftar peserta gagal dimuat. ${error.message}`,
    );
  }

  const directory: Record<string, string[]> = {};
  for (const row of (data ?? []) as Array<{ bill_id: string; name: string }>) {
    if (!directory[row.bill_id]) directory[row.bill_id] = [];
    directory[row.bill_id].push(row.name);
  }
  return directory;
}

export async function getAssignedItemCount(participantId: string): Promise<number> {
  const client = requireSupabase();
  const { count, error } = await client
    .from('item_assignments')
    .select('participant_id', { count: 'exact', head: true })
    .eq('participant_id', participantId);

  if (error) {
    throw new ReceiptServiceError(
      'ASSIGNMENT_COUNT_FAILED',
      500,
      `Jumlah item peserta gagal dimuat. ${error.message}`,
    );
  }

  return typeof count === 'number' ? count : 0;
}

export async function syncParticipants(
  billId: string,
  participants: ParticipantInput[],
): Promise<Participant[]> {
  if (participants.length > 20) {
    throw new ReceiptServiceError(
      'PARTICIPANTS_LIMIT',
      422,
      'Jumlah peserta maksimal 20 orang.',
    );
  }

  const seen = new Set<string>();
  const payload = participants.map((participant, index) => {
    const name = normalizeName(participant.name);
    if (!name) {
      throw new ReceiptServiceError(
        'PARTICIPANT_NAME_EMPTY',
        422,
        'Nama peserta tidak boleh kosong.',
      );
    }

    const key = name.toLocaleLowerCase('id-ID');
    if (seen.has(key)) {
      throw new ReceiptServiceError(
        'PARTICIPANT_DUPLICATE',
        422,
        `Nama "${name}" muncul lebih dari sekali.`,
      );
    }
    seen.add(key);

    return {
      ...(participant.id ? { id: participant.id } : {}),
      name,
      position: index,
    };
  });

  const client = requireSupabase();
  const { data, error } = await client.rpc('sync_bill_participants', {
    p_bill_id: billId,
    p_participants: payload,
  });

  if (error) {
    const missingFunction =
      error.code === 'PGRST202' || /could not find the function/i.test(error.message);
    throw new ReceiptServiceError(
      'PARTICIPANTS_SAVE_FAILED',
      500,
      missingFunction
        ? 'Layanan peserta belum siap. Jalankan migrasi 0004 lalu coba lagi.'
        : `Daftar peserta gagal disimpan. ${error.message}`,
    );
  }

  const rows = Array.isArray(data) ? (data as ParticipantRow[]) : [];
  return rows.map((row) => ({
    id: row.id,
    billId,
    name: row.name,
    position: row.position,
  }));
}

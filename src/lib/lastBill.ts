import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_BILL_KEY = 'splitapp.lastBillId.v1';

export async function setLastBillId(billId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_BILL_KEY, billId);
  } catch {
    // Penyimpanan lokal opsional; tagihan tetap tersimpan di server.
  }
}

export async function getLastBillId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(LAST_BILL_KEY);
  } catch {
    return null;
  }
}

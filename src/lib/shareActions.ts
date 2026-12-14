import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

export async function copyShareText(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

export type ShareOutcome = {
  status: 'shared' | 'dismissed' | 'error';
  message?: string;
};

export async function shareShareText(text: string): Promise<ShareOutcome> {
  try {
    const result = await Share.share({ message: text });
    if (result.action === Share.dismissedAction) {
      return { status: 'dismissed' };
    }
    return { status: 'shared' };
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Berbagi gagal.',
    };
  }
}

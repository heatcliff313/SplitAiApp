import * as ImagePicker from 'expo-image-picker';

import { getErrorMessage } from './errors';

export type PhotoSource = 'camera' | 'library';

export type PickedPhoto = {
  uri: string;
  width: number;
  height: number;
  fileName: string | null;
  mimeType: string | null;
  source: PhotoSource;
};

export type PickOutcome =
  | { status: 'picked'; photo: PickedPhoto }
  | { status: 'cancelled' }
  | { status: 'permission-denied'; source: PhotoSource }
  | { status: 'error'; source: PhotoSource; message: string };

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: 0.9,
  exif: false,
};

function toPhoto(asset: ImagePicker.ImagePickerAsset, source: PhotoSource): PickedPhoto {
  return {
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    fileName: asset.fileName ?? null,
    mimeType: asset.mimeType ?? null,
    source,
  };
}

function fromResult(result: ImagePicker.ImagePickerResult, source: PhotoSource): PickOutcome {
  if (result.canceled) return { status: 'cancelled' };

  const asset = result.assets?.[0];
  if (!asset?.uri) {
    return {
      status: 'error',
      source,
      message: 'Foto tidak dapat dibaca. Coba ambil ulang atau pilih foto lain.',
    };
  }
  return { status: 'picked', photo: toPhoto(asset, source) };
}

export async function pickFromCamera(): Promise<PickOutcome> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return { status: 'permission-denied', source: 'camera' };
    }

    const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
    return fromResult(result, 'camera');
  } catch (error) {
    return { status: 'error', source: 'camera', message: getErrorMessage(error) };
  }
}

export async function pickFromLibrary(): Promise<PickOutcome> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { status: 'permission-denied', source: 'library' };
    }

    const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    return fromResult(result, 'library');
  } catch (error) {
    return { status: 'error', source: 'library', message: getErrorMessage(error) };
  }
}

export function subscribeImagePaste(
  _onOutcome: (outcome: PickOutcome) => void,
): () => void {
  return () => undefined;
}

import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

const MAX_WEB_PHOTO_EDGE = 1024;
const WEB_JPEG_QUALITY = 0.82;

/** Save a picked dog photo so it survives reloads. Native uses app documents; web stores a JPEG data URL. */
export async function persistDogPhoto(dogId: string, sourceUri: string): Promise<string> {
  if (Platform.OS === 'web') {
    return persistPhotoAsDataUrl(sourceUri);
  }

  const root = FileSystem.documentDirectory;
  if (!root) {
    throw new Error('Photo storage is not available on this device.');
  }

  const dir = `${root}dog_photos/`;
  const dirInfo = await FileSystem.getInfoAsync(dir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  const destUri = `${dir}${dogId}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  return destUri;
}

async function persistPhotoAsDataUrl(sourceUri: string): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('Photo storage is not available in this environment.');
  }

  const image = await loadHtmlImage(sourceUri);
  const longest = Math.max(image.width, image.height) || 1;
  const scale = Math.min(1, MAX_WEB_PHOTO_EDGE / longest);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process that photo.');
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', WEB_JPEG_QUALITY);
}

function loadHtmlImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not read that photo.'));
    image.src = uri;
  });
}

import {
  fitTaskPhoto, identifyTaskPhoto, TASK_PHOTO_INPUT_MAX_BYTES, TASK_PHOTO_MAX_BYTES, taskPhotoExtension,
  type TaskPhotoMime,
} from './task-photo';

export async function inspectTaskPhoto(file: File) {
  if (!file.size) throw new Error('Ce fichier est vide.');
  if (file.size > TASK_PHOTO_INPUT_MAX_BYTES) throw new Error('Sélectionnez une photo de 30 Mo au maximum.');
  const mime = identifyTaskPhoto(new Uint8Array(await file.slice(0, 128).arrayBuffer()));
  if (!mime) throw new Error('Sélectionnez une photo JPEG, PNG, WebP ou HEIC. Les PDF sont des documents, pas des photos.');
  return mime;
}

type Decoded = { image: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(blob: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return { image, width: image.width, height: image.height, release: () => image.close() };
    } catch { /* Older browsers or native HEIC may decode via HTMLImageElement. */ }
  }
  const image = new Image();
  image.style.imageOrientation = 'from-image';
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Impossible de lire la photo.'));
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function decodeTaskPhoto(file: File, mime: TaskPhotoMime): Promise<Decoded> {
  const blob = file.type === mime ? file : new Blob([file], { type: mime });
  try {
    return await decode(blob);
  } catch (nativeError) {
    if (mime !== 'image/heic') throw nativeError;
    throw new Error('Cet appareil ne peut pas ouvrir cette photo HEIC. Exportez-la en JPEG ou choisissez une autre photo.');
  }
}

export async function prepareTaskPhoto(file: File, mime: TaskPhotoMime, keepOriginal: boolean) {
  if (keepOriginal) {
    if (mime === 'image/heic') throw new Error('Le stockage accepte le HEIC uniquement converti en JPEG.');
    if (file.size > TASK_PHOTO_MAX_BYTES) throw new Error('Pour garder l’original, choisissez un fichier de 5 Mo maximum.');
    return { file: file.type === mime ? file : new File([file], file.name, { type: mime }), extension: taskPhotoExtension[mime] };
  }
  const decoded = await decodeTaskPhoto(file, mime);
  const canvas = document.createElement('canvas');
  try {
    const { width, height } = fitTaskPhoto(decoded.width, decoded.height);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Ce navigateur ne peut pas redimensionner la photo.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(decoded.image, 0, 0, width, height);
    for (const quality of [0.86, 0.72]) {
      const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (jpeg?.type === 'image/jpeg' && jpeg.size > 0 && jpeg.size <= TASK_PHOTO_MAX_BYTES) {
        return { file: new File([jpeg], 'photo.jpg', { type: 'image/jpeg' }), extension: 'jpg' };
      }
    }
    throw new Error('Impossible de compresser cette photo. Essayez une autre image.');
  } finally {
    decoded.release();
    canvas.width = canvas.height = 0;
  }
}

/** Client-side image helpers (ported from Mini App). */

export const LISTING_MAX_PHOTOS = 10;
export const LISTING_MAX_FILE_SIZE = 5 * 1024 * 1024;
export const LISTING_TITLE_MAX = 100;
export const LISTING_DESCRIPTION_MAX = 4000;

export function safeImageFileName(name: string, ext = 'jpg') {
  const base = (name || 'photo').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_').slice(0, 40);
  return `${base || 'photo'}.${ext}`;
}

export async function compressImageOnClient(file: File, maxSizeMB = 2): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const MAX = 1600;
        if (width > MAX || height > MAX) {
          if (width > height) {
            height = Math.round((height / width) * MAX);
            width = MAX;
          } else {
            width = Math.round((width / height) * MAX);
            height = MAX;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.82;
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('blob'));
              return;
            }
            if (blob.size > maxSizeMB * 1024 * 1024 && quality > 0.45) {
              quality = 0.55;
              canvas.toBlob(
                (smaller) => {
                  if (!smaller) {
                    reject(new Error('blob2'));
                    return;
                  }
                  resolve(
                    new File([smaller], safeImageFileName(file.name, 'jpg'), {
                      type: 'image/jpeg',
                      lastModified: Date.now(),
                    }),
                  );
                },
                'image/jpeg',
                quality,
              );
              return;
            }
            resolve(
              new File([blob], safeImageFileName(file.name, 'jpg'), {
                type: 'image/jpeg',
                lastModified: Date.now(),
              }),
            );
          },
          'image/jpeg',
          quality,
        );
      };
      img.onerror = () => reject(new Error('load'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}

export function isListingImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name || '');
}

/** Mini App style: compress only large files, keep original if compression fails. */
export async function prepareListingPhoto(
  file: File,
): Promise<{ file: File; preview: string } | null> {
  if (!isListingImageFile(file)) return null;
  let out = file;
  try {
    if (file.size > 2 * 1024 * 1024) {
      out = await compressImageOnClient(file, 2);
    }
  } catch {
    out = file;
  }
  return { file: out, preview: URL.createObjectURL(out) };
}

export async function prepareListingPhotos(
  files: File[],
  slots: number,
): Promise<Array<{ file: File; preview: string }>> {
  const slice = files.slice(0, Math.max(0, slots));
  const prepared = await Promise.all(slice.map((file) => prepareListingPhoto(file)));
  return prepared.filter((item): item is { file: File; preview: string } => Boolean(item));
}

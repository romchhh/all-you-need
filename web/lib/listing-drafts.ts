/** Локальні чернетки форми оголошення. localStorage — запис синхронний, переживає закриття WebView. */

export type ListingDraftImage = {
  name: string;
  type: string;
  dataUrl: string;
};

export type ListingDraft = {
  id: string;
  updatedAt: number;
  title: string;
  description: string;
  price: string;
  currency: 'UAH' | 'EUR' | 'USD';
  isFree: boolean;
  isNegotiable: boolean;
  category: string;
  subcategory: string;
  location: string;
  condition: string;
  autoRenew: boolean;
  profileType: 'personal' | 'business';
  images: ListingDraftImage[];
};

const STORAGE_PREFIX = 'ayn-listing-drafts:v1:';
const MAX_DRAFTS = 20;
/** Після стиснення; ~180–250 KB JPEG у base64. */
const MAX_IMAGE_CHARS = 350_000;
const DRAFT_IMAGE_MAX_EDGE = 960;
const memoryDrafts = new Map<string, ListingDraft[]>();

function storageKey(ownerKey: string) {
  return `${STORAGE_PREFIX}${ownerKey}`;
}

function canStore() {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function readAll(ownerKey: string): ListingDraft[] {
  if (!ownerKey) return [];
  if (canStore()) {
    try {
      const raw = localStorage.getItem(storageKey(ownerKey));
      if (raw) {
        const parsed = JSON.parse(raw) as ListingDraft[];
        if (Array.isArray(parsed)) {
          const rows = parsed.filter((row) => row && typeof row.id === 'string');
          memoryDrafts.set(ownerKey, rows);
          return rows;
        }
      }
    } catch {
      /* лишаємо пам'ять сесії */
    }
  }
  return memoryDrafts.get(ownerKey) ?? [];
}

function writeAll(ownerKey: string, drafts: ListingDraft[]) {
  memoryDrafts.set(ownerKey, drafts);
  if (!canStore()) return;

  const tryWrite = (rows: ListingDraft[]) => {
    localStorage.setItem(storageKey(ownerKey), JSON.stringify(rows));
  };

  try {
    tryWrite(drafts);
    return;
  } catch {
    /* quota — зменшуємо фото, повний знімок лишається в memoryDrafts */
  }

  const slimmed = drafts.map((draft, index) => ({
    ...draft,
    images: index === 0 ? draft.images.slice(0, 3) : draft.images.slice(0, 1),
  }));
  try {
    tryWrite(slimmed);
    memoryDrafts.set(ownerKey, slimmed);
    return;
  } catch {
    /* ще менше */
  }

  const thumbsOnly = drafts.map((draft) => ({
    ...draft,
    images: draft.images.slice(0, 1),
  }));
  try {
    tryWrite(thumbsOnly);
    memoryDrafts.set(ownerKey, thumbsOnly);
    return;
  } catch {
    /* без фото — лише текст чернетки */
  }

  const textOnly = drafts.map((draft) => ({ ...draft, images: [] as ListingDraftImage[] }));
  try {
    tryWrite(textOnly);
  } catch {
    /* лишається в пам'яті сесії з фото */
  }
}

export function newListingDraftId() {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function listingDraftHasContent(draft: Omit<ListingDraft, 'id' | 'updatedAt'>): boolean {
  return Boolean(
    draft.title.trim() ||
      draft.description.trim() ||
      draft.price.trim() ||
      draft.category.trim() ||
      draft.subcategory.trim() ||
      draft.location.trim() ||
      draft.isFree ||
      draft.isNegotiable ||
      draft.images.length
  );
}

export function dataUrlToFile(dataUrl: string, name: string): File {
  const comma = dataUrl.indexOf(',');
  const meta = comma >= 0 ? dataUrl.slice(0, comma) : '';
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
  const mime = /data:(.*?);/.exec(meta)?.[1] || 'image/jpeg';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name || 'photo.jpg', { type: mime });
}

export function filesFromListingDraft(draft: ListingDraft | null | undefined): {
  previews: string[];
  files: File[];
} {
  if (!draft?.images?.length) return { previews: [], files: [] };
  const previews: string[] = [];
  const files: File[] = [];
  for (const image of draft.images) {
    if (!image?.dataUrl?.startsWith('data:')) continue;
    try {
      files.push(dataUrlToFile(image.dataUrl, image.name || `photo-${files.length + 1}.jpg`));
      previews.push(image.dataUrl);
    } catch {
      /* пропускаємо бите фото */
    }
  }
  return { previews, files };
}

function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('draft_image_load_failed'));
    img.src = dataUrl;
  });
}

/** Стискає фото чернетки, щоб воно вміщалось у localStorage (не відкидає великі файли). */
async function shrinkDataUrlForDraft(dataUrl: string): Promise<string | null> {
  if (!dataUrl?.startsWith('data:')) return null;
  if (dataUrl.length <= MAX_IMAGE_CHARS) return dataUrl;
  if (typeof document === 'undefined') return null;

  try {
    const img = await loadImageFromDataUrl(dataUrl);
    let width = img.width || 1;
    let height = img.height || 1;
    const maxEdge = DRAFT_IMAGE_MAX_EDGE;
    if (width > maxEdge || height > maxEdge) {
      if (width > height) {
        height = Math.round((height / width) * maxEdge);
        width = maxEdge;
      } else {
        width = Math.round((width / height) * maxEdge);
        height = maxEdge;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let quality = 0.72;
    let next = canvas.toDataURL('image/jpeg', quality);
    while (next.length > MAX_IMAGE_CHARS && quality > 0.35) {
      quality -= 0.1;
      next = canvas.toDataURL('image/jpeg', quality);
    }

    if (next.length > MAX_IMAGE_CHARS) {
      const scale = Math.sqrt(MAX_IMAGE_CHARS / next.length) * 0.92;
      canvas.width = Math.max(1, Math.round(canvas.width * scale));
      canvas.height = Math.max(1, Math.round(canvas.height * scale));
      const resizedCtx = canvas.getContext('2d');
      if (!resizedCtx) return next || null;
      resizedCtx.drawImage(img, 0, 0, canvas.width, canvas.height);
      next = canvas.toDataURL('image/jpeg', 0.5);
    }

    return next || null;
  } catch {
    return null;
  }
}

async function prepareDraftImages(images: ListingDraftImage[]): Promise<ListingDraftImage[]> {
  const out: ListingDraftImage[] = [];
  for (const image of images) {
    if (!image?.dataUrl?.startsWith('data:')) continue;
    const dataUrl =
      image.dataUrl.length <= MAX_IMAGE_CHARS
        ? image.dataUrl
        : (await shrinkDataUrlForDraft(image.dataUrl)) || '';
    if (!dataUrl) continue;
    out.push({
      name: image.name || `photo-${out.length + 1}.jpg`,
      type: 'image/jpeg',
      dataUrl,
    });
    if (out.length >= 10) break;
  }
  return out;
}

export async function listListingDrafts(ownerKey: string): Promise<ListingDraft[]> {
  return readAll(ownerKey).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveListingDraft(ownerKey: string, draft: ListingDraft): Promise<void> {
  if (!ownerKey) return;
  const record: ListingDraft = {
    ...draft,
    images: await prepareDraftImages(draft.images),
  };
  const existing = readAll(ownerKey).filter((row) => row.id !== record.id);
  const next = [record, ...existing]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_DRAFTS);
  writeAll(ownerKey, next);
}

export async function deleteListingDraft(ownerKey: string, id: string): Promise<void> {
  if (!ownerKey || !id) return;
  writeAll(
    ownerKey,
    readAll(ownerKey).filter((row) => row.id !== id)
  );
}

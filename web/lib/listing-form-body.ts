import type { NextRequest } from 'next/server';
import type { ListingImagePart } from '@/lib/listing-images-server';

export type ListingWritePayload = {
  title: string;
  description: string;
  location: string;
  category: string;
  subcategory: string | null;
  isFree: boolean;
  isNegotiable: boolean;
  price: string;
  currency: string;
  condition: string | null;
  autoRenew: boolean;
  profileType: 'personal' | 'business';
  status?: string;
  imageParts: ListingImagePart[];
  hasImageField: boolean;
};

function asBool(value: unknown): boolean {
  return value === true || value === 'true' || value === '1' || value === 'on';
}

function asString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (value instanceof File) return '';
  return String(value);
}

function collectImageParts(values: FormDataEntryValue[]): ListingImagePart[] {
  const parts: ListingImagePart[] = [];
  for (const value of values) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) parts.push({ kind: 'url', value: trimmed });
      continue;
    }
    if (value instanceof File && value.size > 0) {
      parts.push({ kind: 'file', file: value });
    }
  }
  return parts;
}

export async function parseListingWriteRequest(
  request: NextRequest,
): Promise<ListingWritePayload> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    const imageValues = [
      ...form.getAll('image'),
      ...form.getAll('photos'),
      ...form.getAll('images'),
    ];
    const isFree = asBool(form.get('isFree'));
    const isNegotiable = asBool(form.get('isNegotiable'));
    const rawPrice = asString(form.get('price')).trim();
    return {
      title: asString(form.get('title')).trim(),
      description: asString(form.get('description')).trim(),
      location: asString(form.get('location')).trim(),
      category: asString(form.get('category')).trim(),
      subcategory: asString(form.get('subcategory')).trim() || null,
      isFree,
      isNegotiable,
      price: isNegotiable ? 'Договір' : rawPrice,
      currency: asString(form.get('currency')).trim() || 'EUR',
      condition: asString(form.get('condition')).trim() || null,
      autoRenew: asBool(form.get('autoRenew')),
      profileType: asString(form.get('profileType')) === 'business' ? 'business' : 'personal',
      status: asString(form.get('status')).trim() || undefined,
      imageParts: collectImageParts(imageValues),
      hasImageField: imageValues.length > 0 || form.has('imageCount'),
    };
  }

  const body = (await request.json()) as Record<string, unknown>;
  const isFree = asBool(body.isFree);
  const isNegotiable = asBool(body.isNegotiable);
  const images = Array.isArray(body.images) ? body.images.map(String) : [];
  return {
    title: asString(body.title).trim(),
    description: asString(body.description).trim(),
    location: asString(body.location).trim(),
    category: asString(body.category).trim(),
    subcategory: body.subcategory != null ? asString(body.subcategory).trim() || null : null,
    isFree,
    isNegotiable,
    price: isNegotiable ? 'Договір' : asString(body.price).trim(),
    currency: asString(body.currency).trim() || 'EUR',
    condition: body.condition != null ? asString(body.condition).trim() || null : null,
    autoRenew: asBool(body.autoRenew),
    profileType: asString(body.profileType) === 'business' ? 'business' : 'personal',
    status: body.status != null ? asString(body.status).trim() || undefined : undefined,
    imageParts: images
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => ({ kind: 'url' as const, value })),
    hasImageField: Array.isArray(body.images),
  };
}

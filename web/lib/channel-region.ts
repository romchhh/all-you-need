/** Same Hamburg vs rest-of-Germany split the bot uses for channel publish. */
export function isHamburgLocation(location?: string | null): boolean {
  const raw = String(location || '').trim().toLowerCase();
  if (!raw) return false;
  return (
    raw === 'hamburg' ||
    raw.startsWith('hamburg,') ||
    raw.includes('hamburg') ||
    raw.includes('гамбург') ||
    raw.includes('гамбурґ')
  );
}

export function channelRegionFromLocation(
  location?: string | null,
): 'hamburg' | 'other_germany' {
  return isHamburgLocation(location) ? 'hamburg' : 'other_germany';
}

export async function persistChannelListingRegion(
  listingId: number,
  location: string | null | undefined,
): Promise<void> {
  const { prisma } = await import('@/lib/prisma');
  const region = channelRegionFromLocation(location);
  try {
    await prisma.$executeRawUnsafe(
      `UPDATE "TelegramListing" SET region = ? WHERE id = ?`,
      region,
      listingId,
    );
  } catch (error) {
    console.error('[persistChannelListingRegion]', error);
  }
}

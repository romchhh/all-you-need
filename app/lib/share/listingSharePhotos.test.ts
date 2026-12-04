import { describe, expect, it } from 'vitest';
import { normalizeSharePhotoKey, resolveListingSharePhotoUrls } from './listingSharePhotos';

describe('normalizeSharePhotoKey', () => {
  it('strips api prefix and host', () => {
    expect(normalizeSharePhotoKey('/api/images/listings/a.jpg')).toBe('listings/a.jpg');
    expect(normalizeSharePhotoKey('https://cdn.example/api/images/listings/a.jpg')).toBe(
      'listings/a.jpg'
    );
  });
});

describe('resolveListingSharePhotoUrls', () => {
  it('picks optimized path requested by client instead of always first original', () => {
    const urls = resolveListingSharePhotoUrls({
      imagesJson: JSON.stringify(['orig/one.jpg', 'orig/two.jpg']),
      optimizedImagesJson: JSON.stringify(['/listings/one.webp', '/listings/two.webp']),
      requestedPaths: ['/listings/two.webp'],
    });
    expect(urls.length).toBe(1);
    expect(urls[0]).toContain('listings/two.webp');
  });

  it('picks by index when paths differ', () => {
    const urls = resolveListingSharePhotoUrls({
      imagesJson: JSON.stringify(['orig/one.jpg', 'orig/two.jpg']),
      optimizedImagesJson: JSON.stringify(['/listings/one.webp', '/listings/two.webp']),
      requestedIndexes: [1],
    });
    expect(urls.length).toBe(1);
    expect(urls[0]).toContain('listings/two.webp');
  });

  it('falls back to first photo when request empty', () => {
    const urls = resolveListingSharePhotoUrls({
      imagesJson: JSON.stringify(['orig/one.jpg', 'orig/two.jpg']),
      requestedPaths: [],
    });
    expect(urls[0]).toContain('one.jpg');
  });
});

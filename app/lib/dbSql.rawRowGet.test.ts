import { describe, expect, it } from 'vitest';
import { normalizePgBoolean, rawRowGet } from '@/lib/dbSql';

describe('rawRowGet', () => {
  it('reads camelCase keys', () => {
    expect(rawRowGet({ isSaved: 1, inviteLink: 'https://t.me/x' }, 'isSaved')).toBe(1);
    expect(rawRowGet({ isSaved: 1, inviteLink: 'https://t.me/x' }, 'inviteLink')).toBe(
      'https://t.me/x'
    );
  });

  it('reads Postgres-folded lowercase keys used by ShareChat tables', () => {
    const row = { issaved: 1, invitelink: 'https://t.me/baraholkaberlin', catalogchatid: null };
    expect(rawRowGet(row, 'isSaved')).toBe(1);
    expect(rawRowGet(row, 'inviteLink')).toBe('https://t.me/baraholkaberlin');
    expect(rawRowGet(row, 'catalogChatId')).toBeNull();
    expect(normalizePgBoolean(rawRowGet(row, 'isSaved'))).toBe(true);
  });
});

/** Listing created by the Telegram parser (linked from parsed_items). */
export const PARSER_LISTING_SQL = `EXISTS (
  SELECT 1 FROM parsed_items pi
  WHERE pi.marketplace_listing_id = l.id
)`;

export const USER_LISTING_SQL = `NOT ${PARSER_LISTING_SQL}`;

/**
 * Marketplace accounts: web/Mini App users and sellers who posted themselves.
 * Parser-only author rows created by the bot stay out of the users list.
 */
export const MARKETPLACE_USER_SQL = `(
  u.email IS NOT NULL
  OR u."passwordHash" IS NOT NULL
  OR EXISTS (SELECT 1 FROM "AuthIdentity" ai WHERE ai."userId" = u.id)
  OR EXISTS (SELECT 1 FROM "UserSession" us WHERE us."userId" = u.id)
  OR EXISTS (SELECT 1 FROM "TelegramListing" tl WHERE tl."userId" = u.id)
  OR EXISTS (SELECT 1 FROM "BusinessProfile" bp WHERE bp."userId" = u.id)
  OR EXISTS (
    SELECT 1 FROM "Listing" l
    WHERE l."userId" = u.id
      AND NOT EXISTS (
        SELECT 1 FROM parsed_items pi
        WHERE pi.marketplace_listing_id = l.id
      )
  )
)`;

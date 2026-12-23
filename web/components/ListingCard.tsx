import { ProductCard } from '@/components/ProductCard';
import type { WebListingCard } from '@/lib/home';

export function ListingCard({
  card,
  hidePublicStatus,
}: {
  card: WebListingCard;
  hidePublicStatus?: boolean;
}) {
  return <ProductCard card={card} hidePublicStatus={hidePublicStatus} />;
}

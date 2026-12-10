import { ProductCard } from '@/components/ProductCard';
import type { WebListingCard } from '@/lib/home';

export function ListingCard({ card }: { card: WebListingCard }) {
  return <ProductCard card={card} />;
}

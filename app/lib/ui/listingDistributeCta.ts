/** Solid «Поширити» — filled black (not outline); distinct from lime «Рекламувати». */
export function listingDistributeButtonClass(isLight: boolean): string {
  return isLight
    ? 'bg-black border-2 border-black text-white hover:bg-black/90 active:bg-black/80 [&_svg]:text-white'
    : 'bg-white border-2 border-white text-black hover:bg-white/90 active:bg-white/80 [&_svg]:text-black';
}

/** Outline «Поширити» — black border, no green fill; distinct from lime «Рекламувати». */
export function listingDistributeButtonClass(isLight: boolean): string {
  return isLight
    ? 'bg-transparent border-2 border-black text-black hover:bg-black/5 active:bg-black/10 [&_svg]:text-black'
    : 'bg-transparent border-2 border-white text-white hover:bg-white/10 active:bg-white/15 [&_svg]:text-white';
}

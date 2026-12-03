/** Solid «Поширити» — black fill, white border/text; distinct from lime «Рекламувати». */
export function listingDistributeButtonClass(_isLight: boolean): string {
  return 'bg-black border-2 border-white text-white hover:bg-black/90 active:bg-black/80 [&_svg]:text-white';
}

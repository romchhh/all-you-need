export default function Loading() {
  return (
    <div className="tg-container py-16">
      <div className="h-8 w-48 animate-pulse rounded-full bg-[var(--tg-surface)]" />
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="aspect-square animate-pulse rounded-[22px] bg-[var(--tg-surface)]" />
        ))}
      </div>
    </div>
  );
}

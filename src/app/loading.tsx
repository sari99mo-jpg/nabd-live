export default function ExploreLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="h-40 w-full animate-pulse rounded-3xl bg-[#121423]" />
      <div className="flex gap-2 overflow-hidden">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-9 w-24 shrink-0 animate-pulse rounded-xl bg-[#121423]" />)}</div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/3] w-full animate-pulse rounded-2xl bg-[#121423]" />)}</div>
    </div>
  );
}

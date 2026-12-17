export default function AdminLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="h-12 w-64 animate-pulse rounded-2xl bg-[#121423]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#121423]" />)}</div>
      <div className="h-72 animate-pulse rounded-3xl bg-[#121423]" />
    </div>
  );
}

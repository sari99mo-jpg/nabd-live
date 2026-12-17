export default function RoomLoading() {
  return (
    <div className="flex h-dvh w-full flex-col justify-between bg-[#09090f] p-4">
      <div className="flex items-center justify-between"><div className="h-11 w-48 animate-pulse rounded-full bg-[#141626]" /><div className="h-9 w-24 animate-pulse rounded-full bg-[#141626]" /></div>
      <div className="mx-auto h-24 w-24 animate-pulse rounded-full bg-[#141626]" />
      <div className="flex items-end justify-between gap-3"><div className="h-36 w-full max-w-md animate-pulse rounded-2xl bg-[#141626]" /><div className="flex flex-col gap-2"><div className="h-12 w-12 animate-pulse rounded-full bg-[#141626]" /><div className="h-12 w-12 animate-pulse rounded-full bg-[#141626]" /></div></div>
    </div>
  );
}

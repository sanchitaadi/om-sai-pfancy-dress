export default function AdminLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <div className="h-3 w-32 animate-pulse rounded bg-ivory-300" />
          <div className="h-8 w-56 animate-pulse rounded-xl bg-ivory-300" />
        </div>
        <div className="h-10 w-32 animate-pulse rounded-xl bg-ivory-300" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-ivory-300 bg-white"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-2xl border border-ivory-300 bg-white" />
    </div>
  );
}

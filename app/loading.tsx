export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <div className="mb-10 h-12 w-64 animate-pulse rounded-full bg-mist" />
      <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="animate-pulse">
            <div className="aspect-[4/5] rounded-3xl bg-mist" />
            <div className="mt-4 h-4 w-2/3 rounded-full bg-mist" />
            <div className="mt-3 h-3 w-full rounded-full bg-mist" />
          </div>
        ))}
      </div>
    </div>
  );
}

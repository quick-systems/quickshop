/**
 * Skeleton placeholders that mirror the real layout while data loads.
 *
 * Prefer these over a centered spinner: showing the shape of what is coming
 * reads as "almost ready" instead of "nothing here yet".
 */
export function Skeleton({ className = "" }) {
  return <div className={`skeleton ${className}`} />;
}

/** A stat tile placeholder matching the dashboard tiles. */
export function StatTileSkeleton() {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
      <Skeleton className="h-2.5 w-20" />
      <Skeleton className="mt-4 h-8 w-24" />
      <Skeleton className="mt-4 h-1 w-full" />
      <Skeleton className="mt-3 h-2.5 w-28" />
    </div>
  );
}

/** A list-row placeholder matching shop/order/product rows. */
export function RowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-3.5 w-40 max-w-full" />
          <Skeleton className="mt-2 h-2.5 w-24" />
        </div>
      </div>
      <Skeleton className="h-6 w-16" />
    </div>
  );
}

/**
 * A whole-page placeholder for full-page loading states: the standard header
 * plus a few content blocks, offset for the dashboard sidebar. Replaces the
 * lone centered spinner so the layout is visible while data arrives.
 */
export function PageSkeleton({ rows = 3, wide = false }) {
  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div className={`mx-auto w-full ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        <div className="flex items-end justify-between gap-4">
          <div>
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="mt-3 h-8 w-56 max-w-full" />
          </div>
          <Skeleton className="h-9 w-20 rounded-xl" />
        </div>
        <div className="mt-8 flex flex-col gap-4">
          {Array.from({ length: rows }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Placeholder for a single shop's home page: header card (logo + name + total
 * earned), three earning tiles and the plugin row. Mirrors the real layout so
 * the page fills in rather than popping in whole.
 */
export function ShopHomeSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div>
              <Skeleton className="h-6 w-48 max-w-full" />
              <Skeleton className="mt-2 h-3 w-32" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-20 rounded-xl" />
            <Skeleton className="h-9 w-20 rounded-xl" />
          </div>
        </div>
        <div className="mt-8 flex items-end justify-between gap-4 border-t border-white/5 pt-6">
          <div>
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="mt-3 h-8 w-40" />
          </div>
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="mt-4 h-7 w-24" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-3 h-3 w-64 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
    </div>
  );
}

/** A card placeholder matching feature/theme cards. */
export function CardSkeleton() {
  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-5">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-3 h-2.5 w-20" />
      <Skeleton className="mt-4 aspect-video w-full rounded-xl" />
      <Skeleton className="mt-4 h-10 w-full rounded-xl" />
    </div>
  );
}

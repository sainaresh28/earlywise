/** Shown for a moment while a page's code downloads. Soft skeleton blocks, so the screen never flashes blank. */
export function PageFallback() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto w-full max-w-[96rem] space-y-4 p-2 sm:p-4">
      <div className="skeleton h-9 w-56 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div>
      <div className="skeleton h-72" />
    </div>
  );
}

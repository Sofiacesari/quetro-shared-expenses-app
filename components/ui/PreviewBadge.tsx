/** Marks Phase 0 screens that show demo data. Removed when real data arrives. */
export function PreviewBadge() {
  return (
    <div className="flex justify-center pt-3">
      <span className="bg-sand-100 text-micro rounded-full px-3 py-1 font-semibold tracking-wide text-orange-800 uppercase">
        Preview · demo data
      </span>
    </div>
  );
}

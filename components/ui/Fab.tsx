import Link from "next/link";
import { Plus } from "lucide-react";

/**
 * Floating orange "Add expense" pill, centred above the tab bar. A short canvas-coloured
 * fade sits behind it so list content scrolling underneath never clashes with the button.
 * Pages using it should leave ~6rem of bottom padding so their last item can scroll clear.
 */
export function Fab({ href, label = "Add expense" }: { href: string; label?: string }) {
  return (
    <div className="from-canvas pointer-events-none sticky bottom-16 z-10 -mt-24 flex h-24 items-end justify-center bg-linear-to-t from-35% to-transparent pb-3">
      <Link
        href={href}
        className="bg-action text-body shadow-float hover:bg-action-hover pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white transition-transform duration-150 active:scale-[0.98]"
      >
        <Plus size={18} strokeWidth={2.25} aria-hidden="true" />
        {label}
      </Link>
    </div>
  );
}

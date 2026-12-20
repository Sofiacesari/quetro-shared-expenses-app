import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Amount } from "@/components/money/Amount";
import type { GroupSummary } from "@/lib/groups/queries";
import { cn } from "@/lib/cn";
import { GroupCover } from "./GroupCover";

/** Groups overview row: cover · name · members · my balance in this group. */
export function GroupCard({ group, href }: { group: GroupSummary; href?: string }) {
  const net = group.myNet;
  return (
    <Link
      href={href ?? `/groups/${group.id}`}
      className="bg-surface shadow-card rounded-card flex items-center gap-4 p-3.5 pr-4 transition-transform active:scale-[0.99]"
    >
      <GroupCover cover={group.cover} type={group.type} size={64} />
      <div className="min-w-0 flex-1">
        <div className="text-title-sm truncate font-semibold">{group.name}</div>
        <div className="text-caption text-ink-2">
          {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
        </div>
      </div>
      <div className="text-right">
        {net === 0 ? (
          <div className="text-caption text-ink-2">Settled up</div>
        ) : (
          <>
            <div className="text-micro text-ink-2">{net > 0 ? "you are owed" : "you owe"}</div>
            <Amount
              minor={Math.abs(net)}
              currency={group.currency}
              className={cn("text-title-sm font-semibold", net > 0 ? "text-owed" : "text-owe")}
            />
          </>
        )}
      </div>
      <ChevronRight size={18} className="text-ink-3 shrink-0" aria-hidden="true" />
    </Link>
  );
}

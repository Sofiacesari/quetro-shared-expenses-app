import { Avatar } from "@/components/ui/Avatar";
import { Amount } from "@/components/money/Amount";
import type { GroupMember } from "@/lib/groups/queries";
import type { CurrencyCode } from "@/lib/money/currencies";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/** A member with their tag (you · owner · not joined yet · left) and balance. */
export function MemberRow({
  member,
  currency,
  action,
}: {
  member: GroupMember;
  currency: CurrencyCode;
  action?: ReactNode;
}) {
  const tags = [
    member.isMe && "you",
    member.isOwner && "owner",
    member.placeholder && !member.left && "hasn't joined yet",
    member.left && "left",
  ].filter(Boolean);
  return (
    <div className={cn("flex items-center gap-3.5 py-3", member.left && "opacity-60")}>
      <Avatar name={member.name} size={40} />
      <div className="min-w-0 flex-1">
        <div className="text-body-lg truncate font-medium">{member.name}</div>
        {tags.length > 0 && <div className="text-caption text-ink-2">{tags.join(" · ")}</div>}
      </div>
      <div className="text-right">
        {member.net === 0 ? (
          <span className="text-caption text-ink-3">settled</span>
        ) : (
          <Amount
            minor={Math.abs(member.net)}
            currency={currency}
            className={cn("text-body font-semibold", member.net > 0 ? "text-owed" : "text-owe")}
          />
        )}
        {member.net !== 0 && (
          <div className="text-micro text-ink-2">{member.net > 0 ? "is owed" : "owes"}</div>
        )}
      </div>
      {action}
    </div>
  );
}

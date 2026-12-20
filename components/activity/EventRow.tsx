import { Settings2, UserMinus, UserPlus, UserX } from "lucide-react";
import { IconWell, ListRow } from "@/components/ui/ListRow";
import type { ActivityItem } from "@/lib/activity";

type EventItem = Extract<ActivityItem, { actor: string }>;

function sentence(e: EventItem): string {
  switch (e.kind) {
    case "member_joined":
    case "member_claimed":
      return `${e.subject} joined`;
    case "member_left":
      return `${e.subject} left the group`;
    case "member_removed":
      return `${e.actor} removed ${e.subject}`;
    case "member_added":
      return `${e.actor} added ${e.subject}`;
    case "group_updated":
      return `${e.actor} edited the group details`;
  }
}

const ICONS = {
  member_joined: UserPlus,
  member_claimed: UserPlus,
  member_added: UserPlus,
  member_left: UserMinus,
  member_removed: UserX,
  group_updated: Settings2,
};

/** People and group events in the history: quieter than money rows, no amount. */
export function EventRow({ event, caption }: { event: EventItem; caption: string }) {
  const Icon = ICONS[event.kind];
  return (
    <ListRow
      className="min-h-14"
      leading={
        <IconWell>
          <Icon size={18} strokeWidth={1.75} className="text-ink-2" />
        </IconWell>
      }
      title={<span className="text-body font-medium">{sentence(event)}</span>}
      subtitle={caption}
    />
  );
}

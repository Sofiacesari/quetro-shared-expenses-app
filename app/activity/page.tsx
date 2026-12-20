import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { EventRow } from "@/components/activity/EventRow";
import { ExpenseRow } from "@/components/expenses/ExpenseRow";
import { SettlementRow } from "@/components/settle/SettlementRow";
import { AppScreen } from "@/components/ui/AppScreen";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ListGroup } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { ACTIVITY_FILTERS, getActivity, type ActivityFilter, type ActivityItem } from "@/lib/activity";
import { dayHeading, timeOf } from "@/lib/dates";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Activity" };

const PAGE = 40;
const FILTER_LABELS: Record<ActivityFilter, string> = {
  all: "Everything",
  expenses: "Expenses",
  payments: "Payments",
  people: "People",
};

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <AppScreen tab="activity">
      <header className="pt-6">
        <h1 className="text-title-lg font-semibold">Activity</h1>
      </header>
      <div className="bg-sunken mt-4 flex gap-1 rounded-full p-1" aria-label="Activity sections">
        <span className="text-body bg-inverse flex h-10 flex-1 items-center justify-center rounded-full font-semibold text-white">
          History
        </span>
        <span
          className="text-body text-ink-3 flex h-10 flex-1 items-center justify-center rounded-full font-semibold"
          title="Coming soon"
        >
          Insights · soon
        </span>
      </div>
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </AppScreen>
  );
}

async function Feed({ searchParams }: Pick<PageProps<"/activity">, "searchParams">) {
  const q = await searchParams;
  const groupId = typeof q.group === "string" ? q.group : undefined;
  const filter = ACTIVITY_FILTERS.find((f) => f === q.type) ?? "all";
  const show = Math.max(PAGE, Number(q.show) || PAGE);
  const { groups, items, hasMore } = await getActivity({ groupId, filter, limit: show });
  const group = groups.find((g) => g.id === groupId);
  const href = (p: { group?: string; type?: ActivityFilter; show?: number }) => {
    const s = new URLSearchParams();
    const g = "group" in p ? p.group : group?.id;
    const t = "type" in p ? p.type : filter;
    if (g) s.set("group", g);
    if (t && t !== "all") s.set("type", t);
    if (p.show) s.set("show", String(p.show));
    const qs = s.toString();
    return qs ? `/activity?${qs}` : "/activity";
  };

  if (groups.length === 0) {
    return (
      <Card className="mt-8 flex flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="bg-sunken text-ink-2 flex size-12 items-center justify-center rounded-full">
          <History size={22} aria-hidden="true" />
        </span>
        <h2 className="text-title-sm font-semibold">No activity yet</h2>
        <p className="text-body text-ink-2">
          Everything that happens in your groups shows up here: expenses, payments and people joining.
        </p>
        <ButtonLink href="/groups/new" className="mt-2">
          Create a group
        </ButtonLink>
      </Card>
    );
  }

  // Group by day, keeping the newest-first order.
  const days: { day: string; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const last = days.at(-1);
    if (last?.day === item.day) last.items.push(item);
    else days.push({ day: item.day, items: [item] });
  }
  const many = groups.length > 1 && !group;

  return (
    <>
      {groups.length > 1 && (
        <Chips label="Group">
          <Chip href={href({ group: undefined, show: undefined })} active={!group}>
            All groups
          </Chip>
          {groups.map((g) => (
            <Chip key={g.id} href={href({ group: g.id })} active={g.id === group?.id}>
              {g.name}
            </Chip>
          ))}
        </Chips>
      )}
      <Chips label="Type">
        {ACTIVITY_FILTERS.map((f) => (
          <Chip key={f} href={href({ type: f })} active={f === filter}>
            {FILTER_LABELS[f]}
          </Chip>
        ))}
      </Chips>

      {items.length === 0 ? (
        <Card className="mt-6 px-6 py-8 text-center">
          <p className="text-body-lg font-medium">Nothing here yet</p>
          <p className="text-caption text-ink-2 mt-1">
            {filter === "all"
              ? "Add an expense and it will show up here."
              : "Try “Everything” to see all activity."}
          </p>
        </Card>
      ) : (
        days.map(({ day, items }) => (
          <section key={day} className="mt-6">
            <SectionHeader
              title={<span className="text-body text-ink-2 font-semibold">{dayHeading(day)}</span>}
            />
            <Card className="px-4 py-1">
              <ListGroup>
                {items.map((item) => (
                  <Row key={item.key} item={item} showGroup={many} />
                ))}
              </ListGroup>
            </Card>
          </section>
        ))
      )}

      {hasMore && (
        <div className="mt-4 text-center">
          <Link
            href={href({ show: show + PAGE })}
            scroll={false}
            className="text-body text-owe font-semibold"
          >
            Show older
          </Link>
        </div>
      )}
    </>
  );
}

function Row({ item, showGroup }: { item: ActivityItem; showGroup: boolean }) {
  const where = showGroup ? ` · ${item.groupName}` : "";
  if (item.kind === "expense") {
    return (
      <Link href={`/expenses/${item.id}`} className="block">
        <ExpenseRow
          description={item.description}
          categoryKey={item.category}
          subtitle={`${item.paidBy} paid${where}`}
          minor={item.amount}
          currency={item.currency}
          date=""
          impactMinor={item.impact}
          involved={item.involved}
        />
      </Link>
    );
  }
  if (item.kind === "settlement") {
    return (
      <Link href={`/settlements/${item.id}`} className="block">
        <SettlementRow
          from={item.from}
          to={item.to === "You" ? "you" : item.to}
          minor={item.amount}
          currency={item.currency}
          date=""
          note={[item.note, showGroup && item.groupName].filter(Boolean).join(" · ") || undefined}
          recordedBy={
            item.recordedBy === item.from ? undefined : item.recordedBy === "You" ? "you" : item.recordedBy
          }
          cancelledBy={item.cancelledBy ?? undefined}
        />
      </Link>
    );
  }
  return <EventRow event={item} caption={`${timeOf(item.at)}${where}`} />;
}

function Chips({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="-mx-5 mt-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 pb-1 [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </nav>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "text-body flex h-9 shrink-0 items-center rounded-full px-4 font-medium whitespace-nowrap transition-colors",
        active ? "bg-inverse text-white" : "border-line-strong text-ink hover:bg-sunken border",
      )}
    >
      {children}
    </Link>
  );
}

function FeedSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <Skeleton className="h-9 w-64 rounded-full" />
      <Skeleton className="rounded-card h-56" />
      <Skeleton className="rounded-card h-40" />
    </div>
  );
}

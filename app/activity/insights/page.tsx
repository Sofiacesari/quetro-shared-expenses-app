import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChartColumn } from "lucide-react";
import { ActivityHeader } from "@/components/activity/ActivityHeader";
import { GroupCover } from "@/components/groups/GroupCover";
import { MonthBars } from "@/components/insights/MonthBars";
import { RankedBars } from "@/components/insights/RankedBars";
import { HeroAmount } from "@/components/money/HeroAmount";
import { AppScreen } from "@/components/ui/AppScreen";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Chips } from "@/components/ui/Chips";
import { IconWell } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { category } from "@/lib/categories";
import { getInsights } from "@/lib/insights/load";
import { PERIOD_LABELS, PERIODS, percentages, type Mode, type Period } from "@/lib/insights/stats";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Insights" };

export default function InsightsPage({ searchParams }: PageProps<"/activity/insights">) {
  return (
    <AppScreen tab="activity">
      <ActivityHeader active="insights" />
      <Suspense fallback={<InsightsSkeleton />}>
        <Insights searchParams={searchParams} />
      </Suspense>
    </AppScreen>
  );
}

type Params = { period: Period; group?: string; currency?: string; mode: Mode };

async function Insights({ searchParams }: Pick<PageProps<"/activity/insights">, "searchParams">) {
  const q = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const params: Params = {
    period: PERIODS.find((p) => p === q.period) ?? "month",
    group: str(q.group),
    currency: str(q.currency),
    mode: q.mode === "total" ? "total" : "mine",
  };
  const data = await getInsights({
    period: params.period,
    groupId: params.group,
    currency: params.currency,
    mode: params.mode,
  });
  const { stats, scope, currency } = data;
  const group = scope.length === 1 && params.group ? scope[0] : undefined;
  const mode = group ? params.mode : "mine";

  const href = (change: Partial<Params>) => {
    const next = { ...params, ...change };
    const s = new URLSearchParams();
    if (next.period !== "month") s.set("period", next.period);
    if (next.group) s.set("group", next.group);
    else if (next.currency && next.currency !== data.currencies[0]) s.set("currency", next.currency);
    if (next.group && next.mode === "total") s.set("mode", "total");
    const qs = s.toString();
    return qs ? `/activity/insights?${qs}` : "/activity/insights";
  };

  if (data.groups.length === 0 || !currency) {
    return (
      <Card className="mt-8 flex flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="bg-sunken text-ink-2 flex size-12 items-center justify-center rounded-full">
          <ChartColumn size={22} aria-hidden="true" />
        </span>
        <h2 className="text-title-sm font-semibold">No spending to show yet</h2>
        <p className="text-body text-ink-2">
          Once you add expenses in a group, you&apos;ll see where your money goes: by category, by group and
          by month.
        </p>
        <ButtonLink href="/groups/new" className="mt-2">
          Create a group
        </ButtonLink>
      </Card>
    );
  }

  const catPct = percentages(stats.byCategory.map((c) => c.amount));
  const grpPct = percentages(stats.byGroup.map((g) => g.amount));
  const periodLabel = PERIOD_LABELS[params.period].toLowerCase();

  return (
    <>
      <nav aria-label="Period" className="mt-5 flex gap-1">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={href({ period: p })}
            scroll={false}
            aria-current={p === params.period ? "true" : undefined}
            className={cn(
              "text-caption flex h-9 flex-1 items-center justify-center rounded-full font-semibold",
              p === params.period ? "bg-brand-soft text-owe" : "text-ink-2 hover:text-ink",
            )}
          >
            {PERIOD_LABELS[p]}
          </Link>
        ))}
      </nav>

      {data.groups.length > 1 && (
        <Chips label="Group">
          {data.currencies.map((c) => (
            <Chip
              key={c}
              href={href({ group: undefined, currency: c, mode: "mine" })}
              active={!group && c === currency}
            >
              {data.currencies.length > 1 ? `All groups · ${c}` : "All groups"}
            </Chip>
          ))}
          {data.groups.map((g) => (
            <Chip key={g.id} href={href({ group: g.id })} active={g.id === group?.id}>
              {g.name}
            </Chip>
          ))}
        </Chips>
      )}

      {group && (
        <div role="radiogroup" aria-label="Show" className="bg-sunken mt-4 flex gap-1 rounded-full p-1">
          {(["mine", "total"] as const).map((m) => (
            <Link
              key={m}
              href={href({ mode: m })}
              scroll={false}
              role="radio"
              aria-checked={m === mode}
              className={cn(
                "text-body flex h-9 flex-1 items-center justify-center rounded-full font-semibold",
                m === mode ? "bg-inverse text-white" : "text-ink-2 hover:text-ink",
              )}
            >
              {m === "mine" ? "My share" : "Group total"}
            </Link>
          ))}
        </div>
      )}

      <Card glow className="mt-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="text-body text-ink-2">
            {mode === "mine" ? "Your share" : `${group?.name} spent`}
          </div>
        </div>
        <HeroAmount minor={stats.total} currency={currency} className="mt-1" />
        <div className="text-caption text-ink-2 mt-0.5">
          {stats.count === 0
            ? `No expenses ${periodLabel}`
            : `${stats.count} ${stats.count === 1 ? "expense" : "expenses"} · ${PERIOD_LABELS[params.period]}`}
        </div>
      </Card>

      {stats.byCategory.length > 0 && (
        <section className="mt-8">
          <SectionHeader title="By category" />
          <Card className="px-5 py-5">
            <RankedBars
              currency={currency}
              rows={stats.byCategory.map((c, i) => {
                const Icon = category(c.key).icon;
                return {
                  key: c.key,
                  label: category(c.key).label,
                  amount: c.amount,
                  percent: catPct[i],
                  icon: (
                    <IconWell>
                      <Icon size={18} strokeWidth={1.75} />
                    </IconWell>
                  ),
                };
              })}
            />
          </Card>
        </section>
      )}

      {!group && stats.byGroup.length > 1 && (
        <section className="mt-8">
          <SectionHeader title="By group" />
          <Card className="px-5 py-5">
            <RankedBars
              currency={currency}
              rows={stats.byGroup.map((g, i) => {
                const info = scope.find((s) => s.id === g.id)!;
                return {
                  key: g.id,
                  label: info.name,
                  amount: g.amount,
                  percent: grpPct[i],
                  icon: <GroupCover cover={info.cover} type={info.type} size={44} />,
                };
              })}
            />
          </Card>
        </section>
      )}

      <section className="mt-8">
        <SectionHeader title={params.period === "year" ? "By month this year" : "Last 6 months"} />
        <Card className="px-5 py-5">
          <MonthBars months={stats.byMonth} currency={currency} current={data.today.slice(0, 7)} />
        </Card>
      </section>

      <p className="text-caption text-ink-3 mt-4 px-1">
        {mode === "mine"
          ? "Your share is the part of each expense that was for you, whoever paid. "
          : "Group total counts every expense in full. "}
        Payments between you aren&apos;t spending, so they&apos;re not counted.
      </p>
    </>
  );
}

function InsightsSkeleton() {
  return (
    <div className="mt-5 flex flex-col gap-4">
      <Skeleton className="h-9 rounded-full" />
      <Skeleton className="rounded-card h-36" />
      <Skeleton className="rounded-card h-56" />
    </div>
  );
}

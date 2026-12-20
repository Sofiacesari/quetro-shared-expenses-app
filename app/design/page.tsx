import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChevronRight, Plus, Utensils } from "lucide-react";
import { DuckMark } from "@/components/brand/DuckMark";
import { Wordmark } from "@/components/brand/Wordmark";
import { ExpenseRow } from "@/components/expenses/ExpenseRow";
import { Amount } from "@/components/money/Amount";
import { BalanceCard } from "@/components/money/BalanceCard";
import { HeroAmount } from "@/components/money/HeroAmount";
import { DebtRow } from "@/components/settle/DebtRow";
import { SettlementRow } from "@/components/settle/SettlementRow";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { IconButton } from "@/components/ui/IconButton";
import { InfoBox } from "@/components/ui/InfoBox";
import { IconWell, ListGroup, ListRow } from "@/components/ui/ListRow";
import { Skeleton } from "@/components/ui/Skeleton";
import { TextField } from "@/components/ui/TextField";
import { CATEGORIES } from "@/lib/categories";
import { SegmentedDemo } from "./SegmentedDemo";

export const metadata: Metadata = { title: "Design system" };

const SWATCHES = [
  ["Brand orange", "bg-orange-500", "#E15611"],
  ["Action", "bg-orange-600", "#C9480B"],
  ["Burnt red", "bg-ember-700", "#9B3214"],
  ["Charcoal", "bg-neutral-900", "#25231D"],
  ["Sand", "bg-sand-300", "#DEBC9C"],
  ["Linen", "bg-neutral-150", "#ECE4DB"],
  ["Canvas", "bg-canvas", "#F3EBE2"],
  ["Surface", "bg-surface", "#FAF6F1"],
  ["Owed", "bg-green-600", "#3F6B4A"],
] as const;

const TYPE = [
  ["display-xl", "text-display-xl font-medium", "$1.260"],
  ["display-lg", "text-display-lg font-medium", "$12.680"],
  ["display-md", "text-display-md font-medium", "$2.060"],
  ["title-lg", "text-title-lg font-semibold", "Groups"],
  ["title-md", "text-title-md font-semibold", "Bariloche weekend"],
  ["title-sm", "text-title-sm font-semibold", "Recent activity"],
  ["body-lg", "text-body-lg", "Supermarket"],
  ["body", "text-body", "Each person will owe"],
  ["caption", "text-caption text-ink-2", "Dec 18 · 4 members"],
  ["micro", "text-micro font-medium", "HOME"],
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-caption text-ink-2 mb-4 font-semibold tracking-wider uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <div className="flex flex-wrap items-center gap-6">
        <Wordmark size="lg" withDuck />
        <div className="border-line-strong text-title-md text-ink border-l pl-6 leading-snug font-normal">
          Money moves
          <br />
          better together.
        </div>
      </div>
      <p className="text-body text-ink-2 mt-4 max-w-xl">
        Living reference for docs/DESIGN_SYSTEM.md. Every Quetro screen is built from these pieces.
      </p>

      <Section title="Colour">
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-5">
          {SWATCHES.map(([name, cls, hex]) => (
            <div key={name}>
              <div className={`rounded-field border-line h-16 border ${cls}`} />
              <div className="text-caption mt-2 font-semibold">{name}</div>
              <div className="text-caption text-ink-2">{hex}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography · Plus Jakarta Sans">
        <div className="space-y-3">
          {TYPE.map(([token, cls, sample]) => (
            <div key={token} className="flex items-baseline gap-4">
              <span className="text-caption text-ink-2 w-24 shrink-0">{token}</span>
              <span className={`tabular ${cls}`}>{sample}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex items-end gap-8">
          <HeroAmount minor={1268042} currency="ARS" />
          <HeroAmount minor={126000} currency="ARS" size="md" />
        </div>
      </Section>

      <Section title="Brand mark">
        <div className="flex items-end gap-8">
          <DuckMark size={64} />
          <DuckMark size={32} />
          <DuckMark size={20} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="App icon" width={64} height={64} className="shadow-card rounded-[14px]" />
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button icon={<Plus size={18} />}>Add expense</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">See all</Button>
          <Button variant="danger">Delete</Button>
          <Button disabled>Disabled</Button>
          <IconButton label="Add" tone="surface">
            <Plus size={20} />
          </IconButton>
          <IconButton label="Next" tone="surface">
            <ChevronRight size={20} />
          </IconButton>
          <IconButton label="Open" tone="brand">
            <ChevronRight size={20} />
          </IconButton>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Description"
            placeholder="Lunch"
            icon={<Utensils size={20} strokeWidth={1.75} />}
          />
          <SegmentedDemo />
          <InfoBox label="Each person's share" value="$4.200" />
          <InfoBox tone="danger" label="$200 left to assign" />
        </div>
        <div className="mt-4 flex scrollbar-none gap-2.5 overflow-x-auto">
          {CATEGORIES.map((c, i) => (
            <CategoryTile key={c.key} icon={c.icon} label={c.short} selected={i === 0} />
          ))}
        </div>
      </Section>

      <Section title="Avatars">
        <div className="flex items-center gap-4">
          <Avatar name="Sofi" size={52} selected />
          <Avatar name="Mateo" size={52} dimmed />
          <Avatar name="Lucía Pérez" size={52} />
          <Avatar name="Tomi" size={36} />
        </div>
      </Section>

      <Section title="Cards & money">
        <div className="grid gap-6 sm:grid-cols-2">
          <BalanceCard
            label="Overall balance"
            oweMinor={124500}
            owedMinor={1392542}
            currency="ARS"
            action={
              <IconButton label="Open" tone="brand">
                <ChevronRight size={20} />
              </IconButton>
            }
          />
          <Card>
            <ListGroup>
              <DebtRow person="Mateo" direction="owes-you" minor={40000} currency="ARS" group="Couple" />
              <DebtRow person="Lucía" direction="you-owe" minor={15000} currency="ARS" group="Trip" />
            </ListGroup>
          </Card>
        </div>
      </Section>

      <Section title="Lists">
        <Card className="py-1">
          <ListGroup>
            <ExpenseRow
              description="Supermarket"
              categoryKey="groceries"
              group="Couple"
              minor={200000}
              currency="ARS"
              date="Dec 18"
              impactMinor={100000}
            />
            <ExpenseRow
              description="Cabin"
              categoryKey="travel"
              group="Trip"
              minor={24000000}
              currency="ARS"
              date="Dec 16"
              impactMinor={-6000000}
            />
            <SettlementRow
              from="Mateo"
              to="you"
              minor={60000}
              currency="ARS"
              date="Dec 19"
              note="Bank transfer"
              recordedBy="Sofi"
            />
            <SettlementRow
              from="Tomi"
              to="Lucía"
              minor={30000}
              currency="ARS"
              date="Dec 17"
              cancelledBy="Tomi"
            />
            <ListRow
              leading={
                <IconWell>
                  <Utensils size={19} />
                </IconWell>
              }
              title="Plain row"
              subtitle="Caption"
              trailing={<Amount minor={123456} currency="ARS" />}
            />
          </ListGroup>
        </Card>
      </Section>

      <Section title="Loading">
        <div className="space-y-3">
          <Skeleton className="rounded-card h-32" />
          <Skeleton className="h-16" />
        </div>
      </Section>

      <Section title="Horizon (empty states)">
        <div className="glow-horizon rounded-card bg-surface relative flex h-48 flex-col items-center justify-start overflow-hidden pt-8">
          <DuckMark size={40} />
          <p className="text-title-sm mt-3 font-semibold">All settled up</p>
          <p className="text-caption text-ink-2">Nobody owes anything in this group.</p>
        </div>
      </Section>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { GroupForm } from "@/components/groups/GroupForm";
import { InviteLink } from "@/components/groups/InviteLink";
import { MemberRow } from "@/components/groups/MemberRow";
import {
  AddPersonForm,
  DeleteGroupForm,
  LeaveGroupForm,
  RemoveMemberButton,
} from "@/components/groups/MemberForms";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/ui/TopBar";
import { getInviteToken } from "@/lib/groups/actions";
import { getGroup } from "@/lib/groups/queries";
import type { GroupType } from "@/lib/groups/covers";
import { siteOrigin } from "@/lib/site";

export const metadata: Metadata = { title: "Group settings" };

export default function GroupSettingsPage({ params }: PageProps<"/groups/[id]/settings">) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16">
      <Suspense fallback={<Skeleton className="rounded-card mt-16 h-96" />}>
        <Settings params={params} />
      </Suspense>
    </main>
  );
}

async function Settings({ params }: Pick<PageProps<"/groups/[id]/settings">, "params">) {
  const { id } = await params;
  const group = await getGroup(id);
  if (!group) notFound();
  const [invite, origin] = await Promise.all([getInviteToken(group.id), siteOrigin()]);
  const iOwn = group.me.isOwner;

  return (
    <>
      <TopBar
        leading={
          <Link
            href={`/groups/${group.id}`}
            aria-label="Back to group"
            className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </Link>
        }
        title="Group settings"
      />

      <section className="mt-4">
        <SectionHeader title="Invite link" />
        <Card className="p-5">
          <InviteLink
            groupId={group.id}
            groupName={group.name}
            initialToken={invite.token ?? null}
            origin={origin}
          />
        </Card>
      </section>

      <section className="mt-8" id="members">
        <SectionHeader title="Members" />
        <Card className="divide-line divide-y px-5 py-1">
          {group.members.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              currency={group.currency}
              action={
                iOwn && !m.isMe && !m.left ? (
                  <RemoveMemberButton memberId={m.id} name={m.name} currency={group.currency} />
                ) : undefined
              }
            />
          ))}
        </Card>
        <Card className="mt-3 p-5">
          <p className="text-body text-ink-2 mb-3">
            Someone without an account yet? Add them by name so you can split with them now. When they join
            with the link they choose &ldquo;This is me&rdquo; and take over their history.
          </p>
          <AddPersonForm groupId={group.id} />
        </Card>
      </section>

      <section className="mt-8">
        <SectionHeader title="Details" />
        <Card className="p-5">
          <GroupForm
            initial={{
              id: group.id,
              name: group.name,
              type: group.type as GroupType,
              currency: group.currency,
              cover: group.cover,
            }}
            currencyLocked={group.hasHistory}
          />
        </Card>
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <LeaveGroupForm groupId={group.id} groupName={group.name} currency={group.currency} />
        {iOwn && <DeleteGroupForm groupId={group.id} groupName={group.name} />}
        <p className="text-caption text-ink-3 text-center">
          You can leave once you&apos;re settled up.
          {iOwn ? " As the owner, you can delete the group when everyone is settled up." : ""}
        </p>
      </section>
    </>
  );
}

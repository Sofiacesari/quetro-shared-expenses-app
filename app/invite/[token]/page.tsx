import type { Metadata } from "next";
import { Suspense } from "react";
import { Link2Off } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { GroupCover } from "@/components/groups/GroupCover";
import { JoinForm } from "@/components/groups/JoinForm";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireUser } from "@/lib/auth";
import { previewInvite } from "@/lib/groups/queries";

export const metadata: Metadata = { title: "Join a group" };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col px-5 pt-12 pb-10">
      <div className="self-center">
        <Wordmark size="md" withDuck />
      </div>
      <div className="mt-10">
        <Suspense fallback={<Skeleton className="rounded-card h-80" />}>
          <Invite params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Invite({ params }: Pick<PageProps<"/invite/[token]">, "params">) {
  const { token } = await params;
  const user = await requireUser(`/invite/${token}`);
  const result = await previewInvite(token);

  if (!result.ok) {
    return (
      <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
        <span className="bg-sunken text-ink-2 flex size-14 items-center justify-center rounded-full">
          <Link2Off size={24} aria-hidden="true" />
        </span>
        <h1 className="text-title-md font-semibold">
          {result.reason === "expired" ? "This invite has expired" : "This invite doesn't work"}
        </h1>
        <p className="text-body text-ink-2">
          Invite links last 7 days and stop working when someone resets them. Ask for a new one.
        </p>
        <ButtonLink href="/groups" variant="secondary" className="mt-2">
          Go to my groups
        </ButtonLink>
      </Card>
    );
  }

  const invite = result.invite;
  return (
    <Card className="flex flex-col gap-6 p-6">
      <div className="flex flex-col items-center text-center">
        <GroupCover cover={null} type={invite.groupType} size={72} />
        <p className="text-body text-ink-2 mt-4">
          {invite.invitedBy ? `${invite.invitedBy} invited you to` : "You're invited to"}
        </p>
        <h1 className="text-title-lg font-semibold">{invite.groupName}</h1>
        {invite.members.length > 0 && (
          <div className="mt-4 flex items-center">
            {invite.members.slice(0, 5).map((name, i) => (
              <Avatar key={i} name={name} size={36} className="ring-surface -ml-2 ring-2 first:ml-0" />
            ))}
            <span className="text-caption text-ink-2 ml-3">
              {invite.members.slice(0, 3).join(", ")}
              {invite.members.length > 3 ? ` +${invite.members.length - 3}` : ""}
            </span>
          </div>
        )}
      </div>
      {invite.alreadyMember ? (
        <>
          <p className="text-body text-ink-2 text-center">You&apos;re already in this group.</p>
          <ButtonLink href={`/groups/${invite.groupId}`} size="lg" full>
            Open {invite.groupName}
          </ButtonLink>
        </>
      ) : (
        <JoinForm
          token={token}
          groupName={invite.groupName}
          placeholders={invite.placeholders}
          myName={user.displayName}
        />
      )}
    </Card>
  );
}

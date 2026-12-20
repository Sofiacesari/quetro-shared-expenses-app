"use client";

import { useState, useTransition } from "react";
import { Check, Copy, RotateCcw, Share2 } from "lucide-react";
import { getInviteToken } from "@/lib/groups/actions";
import { Button } from "@/components/ui/Button";

/**
 * The group's one invite link (PRODUCT_SPEC §3.3): share it with the phone's share sheet
 * (WhatsApp etc.), copy it, or reset it so the old one stops working.
 */
export function InviteLink({
  groupId,
  groupName,
  initialToken,
  origin,
  compact = false,
}: {
  groupId: string;
  groupName: string;
  initialToken: string | null;
  /** This site's address, e.g. https://quetro-one.vercel.app */
  origin: string;
  compact?: boolean;
}) {
  const [token, setToken] = useState(initialToken);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const url = token ? `${origin}/invite/${token}` : "";
  const text = `Join "${groupName}" on Quetro to share expenses with me:`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied.");
    } catch {
      setMessage("Couldn't copy. Press and hold the link to copy it.");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join ${groupName} on Quetro`, text, url });
      } catch {
        // closed the share sheet: nothing to do
      }
    } else {
      await copy();
    }
  }

  function reset() {
    startTransition(async () => {
      const res = await getInviteToken(groupId, true);
      if (res.token) {
        setToken(res.token);
        setMessage("New link ready. The old one no longer works.");
      } else setMessage(res.error ?? "Couldn't reset the link.");
    });
  }

  if (!token)
    return <p className="text-body text-danger">Couldn&apos;t load the invite link. Refresh to try again.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-sunken text-caption text-ink-2 rounded-field px-4 py-3 break-all select-all">
        {url}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button type="button" onClick={share} icon={<Share2 size={18} aria-hidden="true" />}>
          Share
        </Button>
        <Button type="button" variant="secondary" onClick={copy} icon={<Copy size={18} aria-hidden="true" />}>
          Copy
        </Button>
      </div>
      {message && (
        <p role="status" className="text-caption text-owed flex items-center gap-1.5">
          <Check size={14} aria-hidden="true" /> {message}
        </p>
      )}
      {!compact && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-caption text-ink-3">Anyone with the link can join for 7 days.</p>
          <Button
            type="button"
            variant="ghost"
            onClick={reset}
            disabled={pending}
            icon={<RotateCcw size={16} aria-hidden="true" />}
          >
            {pending ? "Resetting…" : "Reset link"}
          </Button>
        </div>
      )}
    </div>
  );
}

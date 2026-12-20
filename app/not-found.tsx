import { DuckMark } from "@/components/brand/DuckMark";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-3 px-5 text-center">
      <DuckMark size={56} />
      <h1 className="text-title-md mt-2 font-semibold">Nothing here</h1>
      <p className="text-body text-ink-2">
        This page doesn&apos;t exist, or it belongs to a group you&apos;re not in anymore.
      </p>
      <ButtonLink href="/groups" className="mt-3">
        Go to my groups
      </ButtonLink>
    </main>
  );
}

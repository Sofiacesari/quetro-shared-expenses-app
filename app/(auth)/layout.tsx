import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";

/** Shared frame for login, sign-up and password screens: brand on top, then the form. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col px-5 pt-14 pb-10">
        <Link href="/" aria-label="Quetro home" className="self-center">
          <Wordmark size="md" withDuck />
        </Link>
        <p className="text-body text-ink-2 mt-2 text-center">Money moves better together.</p>
        <div className="mt-10">{children}</div>
      </main>
    </div>
  );
}

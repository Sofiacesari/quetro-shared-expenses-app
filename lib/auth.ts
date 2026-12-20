import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  locale: string;
  defaultCurrency: string;
};

/**
 * The signed-in person, or null. The one place that reads the session (the "data access
 * layer"), so every page asks the same question the same way.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, locale, default_currency")
    .eq("id", claims.sub)
    .maybeSingle();
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    displayName: profile?.display_name ?? "",
    locale: profile?.locale ?? "es-AR",
    defaultCurrency: profile?.default_currency ?? "ARS",
  };
}

/** Like getCurrentUser, but sends signed-out visitors to the login page. */
export async function requireUser(next = "/account"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

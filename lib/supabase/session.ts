import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/** Pages anyone can open. Everything else needs an account. */
const PUBLIC_PATHS = [
  "/",
  "/design",
  "/preview",
  "/login",
  "/signup",
  "/forgot-password",
  "/check-email",
  "/auth",
];
/** Pages that make no sense once you're signed in. */
const SIGNED_OUT_ONLY = ["/login", "/signup", "/forgot-password", "/check-email"];

const matches = (path: string, list: string[]) =>
  list.some((p) => (p === "/" ? path === "/" : path === p || path.startsWith(`${p}/`)));

/**
 * Runs before every page (see proxy.ts): refreshes the Supabase session cookie when it is about
 * to expire, sends signed-out visitors of private pages to /login, and signed-in visitors of
 * /login to their account. Real authorization still happens in the database (RLS).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getClaims() verifies the session token; don't run code between createServerClient and this.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;

  const redirectTo = (to: string, keepNext = false) => {
    const target = request.nextUrl.clone();
    target.pathname = to;
    target.search = keepNext ? `?next=${encodeURIComponent(path + request.nextUrl.search)}` : "";
    const redirect = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (!signedIn && !matches(path, PUBLIC_PATHS)) return redirectTo("/login", true);
  if (signedIn && matches(path, SIGNED_OUT_ONLY)) return redirectTo("/account");
  return response;
}

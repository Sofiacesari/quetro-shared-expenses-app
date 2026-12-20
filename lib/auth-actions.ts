"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** What a form shows after a failed submit. Success always redirects. */
export type FormState = { error?: string; values?: Record<string, string> } | undefined;

const MIN_PASSWORD = 8;

/** Only same-site paths, so a crafted ?next= can't send people to another website. */
function safeNext(value: FormDataEntryValue | null, fallback = "/account"): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

/** Where email links should come back to (this site, whichever domain it's on). */
async function origin(): Promise<string> {
  const h = await headers();
  const fromHeader = h.get("origin");
  if (fromHeader) return fromHeader;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** Supabase's messages, in Quetro's voice. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match.";
  if (m.includes("email not confirmed"))
    return "Please confirm your email first. Check your inbox for the link.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Too many emails sent. Please wait a few minutes and try again.";
  if (m.includes("password") && m.includes("characters"))
    return `Use at least ${MIN_PASSWORD} characters for your password.`;
  if (m.includes("weak") || m.includes("pwned"))
    return "That password is too easy to guess. Try a longer one.";
  if (m.includes("same password") || m.includes("different from the old"))
    return "Choose a password you haven't used here before.";
  if (m.includes("valid email") || m.includes("invalid format"))
    return "Check that the email address is right.";
  return "Something went wrong. Please try again.";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", values: { email } };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendly(error.message), values: { email } };
  redirect(safeNext(form.get("next")));
}

/** Passwordless: emails a one-time login link (existing accounts only). */
export async function sendLoginLink(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email");
  if (!email) return { error: "Enter your email and we'll send you a link.", values: { email } };
  const supabase = await createClient();
  const next = safeNext(form.get("next"));
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  // Don't reveal whether an account exists: "no account" looks the same as success.
  if (error && !error.message.toLowerCase().includes("signups not allowed")) {
    return { error: friendly(error.message), values: { email } };
  }
  redirect(`/check-email?for=login&email=${encodeURIComponent(email)}`);
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const name = text(form, "name");
  const email = text(form, "email");
  const password = String(form.get("password") ?? "");
  const values = { name, email };
  if (!name) return { error: "Tell us your name, so your friends know it's you.", values };
  if (name.length > 40) return { error: "Keep your name under 40 characters.", values };
  if (!email) return { error: "Enter your email.", values };
  if (password.length < MIN_PASSWORD)
    return { error: `Use at least ${MIN_PASSWORD} characters for your password.`, values };
  const supabase = await createClient();
  const next = safeNext(form.get("next"));
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: name },
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: friendly(error.message), values };
  redirect(`/check-email?for=signup&email=${encodeURIComponent(email)}`);
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email");
  if (!email) return { error: "Enter the email you signed up with.", values: { email } };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/confirm?next=/account/password`,
  });
  if (error) return { error: friendly(error.message), values: { email } };
  redirect(`/check-email?for=reset&email=${encodeURIComponent(email)}`);
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  if (password.length < MIN_PASSWORD)
    return { error: `Use at least ${MIN_PASSWORD} characters for your password.` };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: friendly(error.message) };
  redirect("/account?saved=password");
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const name = text(form, "name");
  if (!name || name.length > 40) return { error: "Your name needs 1 to 40 characters.", values: { name } };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", data.claims.sub);
  if (error) return { error: "Couldn't save your name. Please try again.", values: { name } };
  redirect("/account?saved=name");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

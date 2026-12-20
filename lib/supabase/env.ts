/**
 * The two public Supabase settings. Both are safe in the browser: the publishable key only
 * allows what Row Level Security allows. The secret key is never used by this app.
 */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. " +
        "Add them to .env.local (local) or the Vercel project's environment variables.",
    );
  }
  return { url, key };
}

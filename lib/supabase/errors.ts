import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Database refusals arrive as { message: "<code>", details: "<json>", hint: "quetro" }
 * (DATA_MODEL §6). This turns them back into a code + extras the UI can explain.
 */
export type DbError = { code: string; detail: Record<string, unknown> };

export function dbError(error: PostgrestError | null): DbError | null {
  if (!error) return null;
  if (error.hint === "quetro") {
    let detail: Record<string, unknown> = {};
    try {
      detail = JSON.parse(error.details || "{}");
    } catch {
      // keep empty
    }
    return { code: error.message, detail };
  }
  return { code: "unexpected", detail: { message: error.message } };
}

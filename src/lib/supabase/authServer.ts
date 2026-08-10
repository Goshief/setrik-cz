import type { User } from "@supabase/supabase-js";

type ServerSupabaseLike = {
  auth: {
    getUser: () => Promise<{
      data: { user: User | null };
      error: { message: string } | null;
    }>;
  };
};

function isRefreshTokenError(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("refresh token") ||
    normalized.includes("invalid jwt") ||
    normalized.includes("jwt expired") ||
    normalized.includes("auth session missing")
  );
}

export async function getServerUserSafe(
  supabase: ServerSupabaseLike,
  timeoutMs = 2000,
): Promise<{ user: User | null; errorMessage: string | null }> {
  try {
    const result = await Promise.race([
      supabase.auth.getUser(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("supabase getUser timeout")), timeoutMs),
      ),
    ]);

    if (result.error) {
      return { user: null, errorMessage: result.error.message };
    }

    return { user: result.data.user ?? null, errorMessage: null };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "supabase getUser unknown error";
    return { user: null, errorMessage: message };
  }
}

export function shouldTreatAsGuest(errorMessage: string | null): boolean {
  if (!errorMessage) return false;
  return isRefreshTokenError(errorMessage) || errorMessage.includes("timeout");
}


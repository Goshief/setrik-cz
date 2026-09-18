import { describe, expect, it, afterEach } from "vitest";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
  isSupabaseEnvComplete,
} from "@/lib/supabaseEnv";

const ORIGINAL_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ORIGINAL_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
const ORIGINAL_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ORIGINAL_SUPABASE_URL = process.env.SUPABASE_URL;

function restore(name: string, value: string | undefined) {
  if (value == null) delete process.env[name];
  else process.env[name] = value;
}

describe("supabaseEnv", () => {
  afterEach(() => {
    restore("NEXT_PUBLIC_SUPABASE_URL", ORIGINAL_URL);
    restore("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY", ORIGINAL_KEY);
    restore("NEXT_PUBLIC_SUPABASE_ANON_KEY", ORIGINAL_ANON);
    restore("SUPABASE_URL", ORIGINAL_SUPABASE_URL);
  });

  it("requires explicit Supabase configuration", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
    expect(getSupabaseUrlFromEnv()).toBeUndefined();
    expect(isSupabaseEnvComplete()).toBe(false);
  });

  it("accepts the recovered active Setrik project", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL =
      "https://qeemacnpokbklmmyidet.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY =
      "sb_publishable_test";
    expect(getSupabaseUrlFromEnv()).toBe(
      "https://qeemacnpokbklmmyidet.supabase.co",
    );
    expect(getSupabaseAnonOrPublishableKeyFromEnv()).toBe(
      "sb_publishable_test",
    );
    expect(isSupabaseEnvComplete()).toBe(true);
  });
});

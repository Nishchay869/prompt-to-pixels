import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeSupabaseUrl, supabaseEnv } from "@/lib/supabase-env";

afterEach(() => vi.unstubAllEnvs());

describe("normalizeSupabaseUrl", () => {
  it("strips paths such as /rest/v1/", () => {
    expect(normalizeSupabaseUrl("https://abc.supabase.co/rest/v1/")).toBe("https://abc.supabase.co");
    expect(normalizeSupabaseUrl(" https://abc.supabase.co/ ")).toBe("https://abc.supabase.co");
  });
  it("rejects missing or invalid values", () => {
    expect(normalizeSupabaseUrl(undefined)).toBeNull();
    expect(normalizeSupabaseUrl("not a url")).toBeNull();
  });
});

describe("supabaseEnv", () => {
  it("swaps keys pasted into each other's variables", () => {
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co/rest/v1/");
    vi.stubEnv("SUPABASE_ANON_KEY", "sb_secret_xyz");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_publishable_abc");
    expect(supabaseEnv()).toEqual({
      url: "https://abc.supabase.co",
      anonKey: "sb_publishable_abc",
      serviceKey: "sb_secret_xyz",
    });
  });

  it("never uses a private key as the public one", () => {
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "sb_secret_only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(supabaseEnv().anonKey).toBeNull();
  });

  it("classifies legacy JWT keys by their role claim", () => {
    const jwt = (role: string) => `x.${btoa(JSON.stringify({ role }))}.y`;
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", jwt("service_role"));
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", jwt("anon"));
    const env = supabaseEnv();
    expect(env.anonKey).toBe(jwt("anon"));
    expect(env.serviceKey).toBe(jwt("service_role"));
  });
});

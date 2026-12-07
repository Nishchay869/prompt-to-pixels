import { describe, expect, it } from "vitest";
import { authError, checkPassword, readCredentials, readEmail, safeNext } from "@/lib/auth-claim";

describe("safeNext (open-redirect guard)", () => {
  it("allows same-site paths only", () => {
    expect(safeNext("/c/123?x=1")).toBe("/c/123?x=1");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});

describe("credentials", () => {
  it("normalises email and enforces password length", () => {
    expect(readEmail({ email: "  Me@Example.COM " })).toBe("me@example.com");
    expect(readEmail({ email: "nope" })).toBeNull();
    expect(checkPassword("short")).toMatch(/at least 8/);
    expect(checkPassword("x".repeat(73))).toMatch(/72/);
    expect(readCredentials({ email: "a@b.co", password: "longenough" })).toEqual({ email: "a@b.co", password: "longenough" });
    expect(readCredentials({ email: "a@b.co", password: "short" })).toMatch(/at least 8/);
  });
});

describe("authError", () => {
  it("maps Supabase codes to actionable messages", () => {
    expect(authError({ code: "invalid_credentials" }, "x")).toEqual({ status: 401, message: "Wrong email or password." });
    expect(authError({ code: "over_email_send_rate_limit" }, "x").status).toBe(429);
    expect(authError({ name: "AuthRetryableFetchError", status: 0 }, "x").status).toBe(503);
    expect(authError({ code: "email_address_not_authorized" }, "x").message).toMatch(/team members/);
    expect(authError({ code: "something_new" }, "Fallback")).toEqual({ status: 400, message: "Fallback" });
  });
});

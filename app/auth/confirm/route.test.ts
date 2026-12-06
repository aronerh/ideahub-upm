import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/auth/confirm/route";
import { createClient } from "@/lib/supabase/server";

// IH-88: the confirmation email link, without the live Supabase project.

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
const cookieStore = vi.hoisted(() => ({
  saved: undefined as string | undefined,
  get: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
// Like Next.js, redirect stops the handler by throwing.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

const verifyOtp = vi.fn();

function confirmLink(query = "?token_hash=hash&type=email") {
  return { nextUrl: new URL(`https://ideahub.example/auth/confirm${query}`) } as NextRequest;
}

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.saved = undefined;
  cookieStore.get.mockImplementation((name: string) =>
    name === "return_to" && cookieStore.saved !== undefined ? { name, value: cookieStore.saved } : undefined,
  );
  verifyOtp.mockResolvedValue({ data: { user: { email: "investor@example.com" } }, error: null });
  vi.mocked(createClient).mockResolvedValue({
    auth: { verifyOtp },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
});

describe("GET /auth/confirm", () => {
  it("takes the new user back to the idea they signed up from, once", async () => {
    cookieStore.saved = "/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b";

    await expect(GET(confirmLink())).rejects.toThrow("redirect:/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: "hash" });
    expect(cookieStore.delete).toHaveBeenCalledWith("return_to");
  });

  it("sends a new UPM student to the publish form when they didn't sign up from an idea", async () => {
    verifyOtp.mockResolvedValue({ data: { user: { email: "lucia@alumnos.upm.es" } }, error: null });

    await expect(GET(confirmLink())).rejects.toThrow("redirect:/ideas/new");
    expect(cookieStore.delete).toHaveBeenCalledWith("return_to");
  });

  it("still takes a UPM student back to the idea they signed up from", async () => {
    cookieStore.saved = "/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b";
    verifyOtp.mockResolvedValue({ data: { user: { email: "lucia@alumnos.upm.es" } }, error: null });

    await expect(GET(confirmLink())).rejects.toThrow("redirect:/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b");
  });

  it("sends anyone else home when they didn't sign up from an idea", async () => {
    await expect(GET(confirmLink())).rejects.toThrow(/^redirect:\/$/);
    expect(cookieStore.delete).toHaveBeenCalledWith("return_to");
  });

  it("ignores a saved address on another website", async () => {
    cookieStore.saved = "//evil.example";

    await expect(GET(confirmLink())).rejects.toThrow(/^redirect:\/$/);
  });

  it("shows the error page, and keeps the saved idea, when the link doesn't work", async () => {
    cookieStore.saved = "/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b";
    verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "Token has expired" } });

    await expect(GET(confirmLink())).rejects.toThrow("redirect:/auth/error");
    expect(cookieStore.delete).not.toHaveBeenCalled();
  });

  it("shows the error page for a link without a token", async () => {
    await expect(GET(confirmLink(""))).rejects.toThrow("redirect:/auth/error");
    expect(verifyOtp).not.toHaveBeenCalled();
  });
});

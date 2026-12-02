import { beforeEach, describe, expect, it, vi } from "vitest";
import { signIn, signUp } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

// Signing up without the live Supabase project: its auth client is a stand-in.

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
// IH-87: the return_to cookie is set and cleared through this stand-in.
const cookieStore = vi.hoisted(() => ({ set: vi.fn(), delete: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "http://localhost:3000" }),
  cookies: async () => cookieStore,
}));
// Like Next.js, redirect stops the action by throwing.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

const authSignUp = vi.fn();
const authSignIn = vi.fn();
// IH-113: from("ideas").select("title").eq("id", id).maybeSingle() → the idea named on the check-email page.
let ideaTitle: { title: string } | null;
const ideaEq = vi.fn();

// IH-88: next is the hidden field the sign-in and sign-up forms post (IH-87).
function formWith(email: string, password: string, next?: string) {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  if (next !== undefined) formData.set("next", next);
  return formData;
}

const ideaPath = "/ideas/3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b";

beforeEach(() => {
  vi.clearAllMocks();
  authSignIn.mockResolvedValue({ error: null });
  ideaTitle = { title: "Campus bike share" };
  ideaEq.mockImplementation(() => ({ maybeSingle: async () => ({ data: ideaTitle }) }));
  vi.mocked(createClient).mockResolvedValue({
    auth: { signUp: authSignUp, signInWithPassword: authSignIn },
    from: () => ({ select: () => ({ eq: ideaEq }) }),
  } as unknown as Awaited<ReturnType<typeof createClient>>);
});

// IH-88: back to the idea after signing in (IH-87).
describe("signIn", () => {
  it("takes the user back to the idea they came from", async () => {
    await expect(signIn({}, formWith("bob@gmail.com", "secret1", ideaPath))).rejects.toThrow(
      `redirect:${ideaPath}`,
    );
  });

  it("goes home without an idea to return to", async () => {
    await expect(signIn({}, formWith("bob@gmail.com", "secret1"))).rejects.toThrow(/^redirect:\/$/);
  });

  it("never sends the user to another website", async () => {
    await expect(signIn({}, formWith("bob@gmail.com", "secret1", "//evil.example"))).rejects.toThrow(
      /^redirect:\/$/,
    );
  });

  it("stays on the form when the password is wrong", async () => {
    authSignIn.mockResolvedValue({ error: { code: "invalid_credentials" } });

    const state = await signIn({}, formWith("bob@gmail.com", "wrong1", ideaPath));

    expect(state.email).toBe("bob@gmail.com");
    expect(state.formError).toBeTruthy();
  });
});

describe("signUp", () => {
  it("takes a newly signed-in student to the publish form", async () => {
    authSignUp.mockResolvedValue({ data: { session: { access_token: "token" } }, error: null });

    await expect(signUp({}, formWith("ana@alumnos.upm.es", "secret1"))).rejects.toThrow(
      "redirect:/ideas/new",
    );
  });

  it("asks the student to check their email when confirmation is on", async () => {
    authSignUp.mockResolvedValue({ data: { session: null }, error: null });

    await expect(signUp({}, formWith("ana@alumnos.upm.es", "secret1"))).resolves.toEqual({
      confirmationSentTo: "ana@alumnos.upm.es",
    });
  });

  // IH-87 review: an older, unconfirmed sign-up from an idea must not redirect a later one.
  it("clears the saved idea when signing up without one", async () => {
    authSignUp.mockResolvedValue({ data: { session: null }, error: null });

    await signUp({}, formWith("ana@alumnos.upm.es", "secret1"));

    expect(cookieStore.delete).toHaveBeenCalledWith("return_to");
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  // IH-88: signing up from an idea (IH-87).
  it("takes a newly signed-in user back to the idea instead of the publish form", async () => {
    authSignUp.mockResolvedValue({ data: { session: { access_token: "token" } }, error: null });

    await expect(signUp({}, formWith("bob@gmail.com", "secret1", ideaPath))).rejects.toThrow(
      `redirect:${ideaPath}`,
    );
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("saves the idea for the confirmation link when the email still has to be confirmed", async () => {
    authSignUp.mockResolvedValue({ data: { session: null }, error: null });

    await expect(signUp({}, formWith("bob@gmail.com", "secret1", ideaPath))).resolves.toEqual({
      confirmationSentTo: "bob@gmail.com",
      returnsAfterConfirm: true,
      returnToIdeaTitle: "Campus bike share",
    });
    expect(ideaEq).toHaveBeenCalledWith("id", "3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b");
    expect(cookieStore.set).toHaveBeenCalledWith(
      "return_to",
      ideaPath,
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 }),
    );
  });

  // IH-113
  it("still says the user comes back when the idea's title can't be found", async () => {
    authSignUp.mockResolvedValue({ data: { session: null }, error: null });
    ideaTitle = null;

    await expect(signUp({}, formWith("bob@gmail.com", "secret1", ideaPath))).resolves.toEqual({
      confirmationSentTo: "bob@gmail.com",
      returnsAfterConfirm: true,
      returnToIdeaTitle: undefined,
    });
  });

  it("doesn't look up an idea when next isn't an idea page", async () => {
    authSignUp.mockResolvedValue({ data: { session: null }, error: null });

    const state = await signUp({}, formWith("bob@gmail.com", "secret1", "/ideas/new"));

    expect(state).toEqual({ confirmationSentTo: "bob@gmail.com", returnsAfterConfirm: true, returnToIdeaTitle: undefined });
    expect(ideaEq).not.toHaveBeenCalled();
  });

  it("doesn't save an address on another website", async () => {
    authSignUp.mockResolvedValue({ data: { session: null }, error: null });

    await signUp({}, formWith("bob@gmail.com", "secret1", "https://evil.example"));

    expect(cookieStore.set).not.toHaveBeenCalled();
    expect(cookieStore.delete).toHaveBeenCalledWith("return_to");
  });

  it("does not call Supabase when the password is too short", async () => {
    const state = await signUp({}, formWith("ana@alumnos.upm.es", "abc"));

    expect(state.fieldErrors).toEqual({ password: "Use at least 6 characters." });
    expect(authSignUp).not.toHaveBeenCalled();
  });
});

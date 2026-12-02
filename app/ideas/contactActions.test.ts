import { beforeEach, describe, expect, it, vi } from "vitest";
import { refresh } from "next/cache";
import { markContactRequestsRead, requestContact } from "@/app/ideas/contactActions";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { notifyTeam } from "@/lib/contact/notifyTeam";
import { createClient } from "@/lib/supabase/server";

// IH-42: saving a contact request and emailing the team, without the live database or a real email.

vi.mock("@/lib/auth/currentUser", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/contact/notifyTeam", () => ({ notifyTeam: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const request = vi.hoisted(() => ({ origin: "https://preview.example" as string | null }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(request.origin ? { origin: request.origin } : {}),
}));
// Like Next.js, redirect stops the action by throwing.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

const ideaId = "3f2b8c1e-9d4a-4b6e-8f0a-1c2d3e4f5a6b";
const authorId = "author-1";

let idea: { id: string; title: string; author_id: string } | null;
let insertError: { message: string } | null;
const insert = vi.fn();
// select("id").eq("idea_id").eq("requester_id").limit(1): this investor's earlier requests about the idea.
let earlierRequests: { id: string }[];
const earlierEq = vi.fn();
// IH-98: update(...).eq("idea_id", id).is("read_at", null), recorded step by step.
let updateError: { message: string } | null;
const update = vi.fn();
const updateEq = vi.fn();
const updateIs = vi.fn();

function formWith(values: Record<string, string>) {
  const formData = new FormData();
  const defaults = {
    investor_name: "Bob Investor",
    investor_organisation: "Example Ventures",
  };
  for (const [field, value] of Object.entries({ ...defaults, ...values })) {
    formData.set(field, value);
  }
  return formData;
}

function signInAs(id: string | null, email = "bob@gmail.com") {
  vi.mocked(getCurrentUser).mockResolvedValue(id ? { id, email } : null);
}

beforeEach(() => {
  vi.clearAllMocks();
  request.origin = "https://preview.example";
  idea ={ id: ideaId, title: "Study room finder", author_id: authorId };
  insertError = null;
  earlierRequests = [];
  earlierEq.mockImplementation(() => ({ eq: earlierEq, limit: async () => ({ data: earlierRequests }) }));
  insert.mockImplementation(async () => ({ error: insertError }));
  updateError = null;
  updateIs.mockImplementation(async () => ({ error: updateError }));
  updateEq.mockReturnValue({ is: updateIs });
  update.mockReturnValue({ eq: updateEq });
  vi.mocked(createClient).mockResolvedValue({
    from: (table: string) =>
      table === "ideas"
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: idea }) }) }) }
        : { insert, update, select: () => ({ eq: earlierEq }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
  vi.mocked(notifyTeam).mockResolvedValue("sent");
  signInAs("investor-1");
});

describe("requestContact", () => {
  it("sends nothing when this investor already contacted the team, and says so", async () => {
    earlierRequests = [{ id: "r1" }];
    const state = await requestContact({}, formWith({ idea_id: ideaId, message: "Hello again." }));

    expect(state.formError).toBe("You’ve already contacted this team. Reply in your conversation with them instead.");
    expect(state.message).toBe("Hello again.");
    expect(earlierEq).toHaveBeenCalledWith("idea_id", ideaId);
    expect(earlierEq).toHaveBeenCalledWith("requester_id", "investor-1");
    expect(insert).not.toHaveBeenCalled();
    expect(notifyTeam).not.toHaveBeenCalled();
  });

  it("reloads the page after sending, so the form makes way for the conversation", async () => {
    await requestContact({}, formWith({ idea_id: ideaId, message: "Let's talk." }));

    expect(refresh).toHaveBeenCalled();
  });

  it("saves the request and emails the idea's author", async () => {
    const state = await requestContact({}, formWith({ idea_id: ideaId, message: "  Let's talk.  " }));

    expect(state).toEqual({ sent: true });
    expect(insert).toHaveBeenCalledWith({
      idea_id: ideaId,
      investor_name: "Bob Investor",
      investor_organisation: "Example Ventures",
      message: "Let's talk.",
    });
    expect(notifyTeam).toHaveBeenCalledWith({
      authorId,
      ideaTitle: "Study room finder",
      ideaUrl: `https://preview.example/ideas/${ideaId}`,
      requesterEmail: "bob@gmail.com",
      investorName: "Bob Investor",
      investorOrganisation: "Example Ventures",
      message: "Let's talk.",
    });
  });

  it("links the idea on the live site when the request carries no origin", async () => {
    request.origin = null;

    await requestContact({}, formWith({ idea_id: ideaId, message: "Hi" }));

    expect(notifyTeam).toHaveBeenCalledWith(
      expect.objectContaining({ ideaUrl: `https://ideahub-upm.vercel.app/ideas/${ideaId}` }),
    );
  });

  // IH-88: and back to this idea afterwards (IH-87).
  it("sends visitors to sign in, then back to the idea", async () => {
    signInAs(null);

    await expect(requestContact({}, formWith({ idea_id: ideaId, message: "Hi" }))).rejects.toThrow(
      `redirect:/sign-in?next=%2Fideas%2F${ideaId}`,
    );
    expect(insert).not.toHaveBeenCalled();
  });

  it("sends visitors to a plain sign-in when the idea id isn't valid", async () => {
    signInAs(null);

    await expect(requestContact({}, formWith({ idea_id: "../evil", message: "Hi" }))).rejects.toThrow(
      /^redirect:\/sign-in$/,
    );
  });

  it.each([
    ["", "Write a message for the team."],
    ["a".repeat(1001), "Use at most 1000 characters."],
  ])("saves nothing when the message is %#, and keeps what was typed", async (message, error) => {
    const state = await requestContact({}, formWith({ idea_id: ideaId, message }));

    expect(state).toEqual({
      investorName: "Bob Investor",
      investorOrganisation: "Example Ventures",
      message,
      messageError: error,
    });
    expect(insert).not.toHaveBeenCalled();
    expect(notifyTeam).not.toHaveBeenCalled();
  });

  it.each([["not-an-id"], [ideaId]])("says so when the idea doesn't exist (%s)", async (id) => {
    idea = null;
    const state = await requestContact({}, formWith({ idea_id: id, message: "Hi" }));

    expect(state.formError).toBe("This idea isn’t there any more.");
    expect(insert).not.toHaveBeenCalled();
  });

  it("doesn't let an author contact their own idea", async () => {
    signInAs(authorId, "ana@alumnos.upm.es");
    const state = await requestContact({}, formWith({ idea_id: ideaId, message: "Hi" }));

    expect(state.formError).toBe("This is your own idea.");
    expect(insert).not.toHaveBeenCalled();
  });

  it("emails nobody when the request couldn't be saved", async () => {
    insertError = { message: "new row violates row-level security policy" };
    const state = await requestContact({}, formWith({ idea_id: ideaId, message: "Hi" }));

    expect(state).toEqual({
      investorName: "Bob Investor",
      investorOrganisation: "Example Ventures",
      message: "Hi",
      formError: "Your request couldn’t be sent. Try again in a moment.",
    });
    expect(notifyTeam).not.toHaveBeenCalled();
  });

  it("still confirms the request when the email isn't sent", async () => {
    vi.mocked(notifyTeam).mockResolvedValue("failed");
    const state = await requestContact({}, formWith({ idea_id: ideaId, message: "Hi" }));

    expect(state).toEqual({ sent: true });
  });

  it("returns exact investor detail errors and preserves what was typed", async () => {
    const state = await requestContact(
      {},
      formWith({
        idea_id: ideaId,
        investor_name: "",
        investor_organisation: "",
        message: "Hi",
      }),
    );

    expect(state).toEqual({
      investorName: "",
      investorNameError: "Write your name.",
      investorOrganisation: "",
      investorOrganisationError: "Write the organisation you represent.",
      message: "Hi",
      messageError: undefined,
    });
    expect(insert).not.toHaveBeenCalled();
  });
});

// IH-98: opening the idea page marks its contact requests as read.
describe("markContactRequestsRead", () => {
  it("marks the idea's unread requests as read and refreshes the page for the badge", async () => {
    signInAs(authorId, "ana@alumnos.upm.es");

    await markContactRequestsRead(ideaId);

    expect(update).toHaveBeenCalledWith({ read_at: expect.any(String) });
    expect(Number.isNaN(Date.parse(update.mock.calls[0][0].read_at))).toBe(false);
    expect(updateEq).toHaveBeenCalledWith("idea_id", ideaId);
    expect(updateIs).toHaveBeenCalledWith("read_at", null);
    expect(refresh).toHaveBeenCalled();
  });

  it("does nothing for a visitor", async () => {
    signInAs(null);

    await markContactRequestsRead(ideaId);

    expect(update).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("doesn't refresh when saving fails, so the badge stays for the next visit", async () => {
    signInAs(authorId, "ana@alumnos.upm.es");
    updateError = { message: "permission denied" };

    await markContactRequestsRead(ideaId);

    expect(refresh).not.toHaveBeenCalled();
  });
});

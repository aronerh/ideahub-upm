
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdeaDetail } from "@/app/ideas/ideaDetail";
import type { Idea } from "@/lib/ideas/ideas";

// Mock the Delete component to avoid server-only imports.
vi.mock("@/app/ideas/deleteIdeaButton", () => ({
  DeleteIdeaButton: () => (
    <button type="button">Delete idea</button>
  ),
}));

afterEach(cleanup);

const idea: Idea = {
  id: "00000000-0000-4000-8000-000000000001",
  author_id: "00000000-0000-4000-8000-0000000000aa",
  title: "Campus bike share",
  pitch: "Borrow a bike between Montegancedo and Ciudad Universitaria.",
  problem: "The bus between campuses is slow and crowded.",
  solution: "Docking stations at both campuses.\nUnlock a bike with the UPM card.",
  team_members: "Marco Grilli, Aron Herreros",
  created_at: "2026-10-27T10:00:00Z",
  problem_private: false,
  solution_private: false,
  team_private: true,
  sector: "health",
  stage: "prototype",
};

describe("IdeaDetail", () => {
  // IH-72: the badge shows for visitors too, next to the publication date.
  it("shows a UPM student badge", () => {
    render(<IdeaDetail idea={idea} />);

    expect(within(screen.getByRole("article")).getByText("UPM student")).toBeTruthy();
  });

  it("shows all 5 fields", () => {
    render(<IdeaDetail idea={idea} />);
    const article = screen.getByRole("article");

    expect(
      within(article).getByRole("heading", { level: 1 }).textContent
    ).toBe("Campus bike share");

    expect(article.textContent).toContain(
      "Borrow a bike between Montegancedo and Ciudad Universitaria."
    );

    for (const [heading, body] of [
      ["Problem", idea.problem],
      ["Solution", idea.solution],
      ["Team members", idea.team_members],
    ] as const) {
      const section = within(article)
        .getByRole("heading", { level: 2, name: heading })
        .parentElement!;

      expect(section.textContent).toContain(body);
    }
  });

  // IH-38: the database sends null for what a visitor can't see.
  it("locks hidden details with a sign-in button and shows the rest", () => {
    render(<IdeaDetail idea={{ ...idea, problem: null, team_members: null, problem_private: true }} />);
    const article = screen.getByRole("article");

    for (const heading of ["Problem", "Team members"]) {
      const section = within(article).getByRole("heading", { level: 2, name: heading }).parentElement!;
      expect(section.textContent).toContain("Anyone with an IdeaHub account can read this.");
      expect(within(section).getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(`/sign-in?next=%2Fideas%2F${idea.id}`);
    }
    expect(article.textContent).toContain(idea.solution);
  });

  // IH-40: a private detail the database did send (the reader is signed in) is shown, not locked.
  it("shows private details to a signed-in reader without a lock", () => {
    render(<IdeaDetail idea={{ ...idea, problem_private: true, solution_private: true }} />);
    const article = screen.getByRole("article");

    expect(article.textContent).toContain(idea.problem);
    expect(article.textContent).toContain(idea.solution);
    expect(article.textContent).not.toContain("Anyone with an IdeaHub account can read this.");
    expect(within(article).queryByRole("link", { name: "Sign in" })).toBeNull();
  });

  // IH-95: the database sends a public team to visitors too, so it shows without a lock.
  it("shows a public team to a visitor while a private problem stays locked", () => {
    render(<IdeaDetail idea={{ ...idea, problem: null, problem_private: true, team_private: false }} />);
    const article = screen.getByRole("article");
    const team = within(article).getByRole("heading", { level: 2, name: "Team members" }).parentElement!;
    const problem = within(article).getByRole("heading", { level: 2, name: "Problem" }).parentElement!;

    expect(team.textContent).toContain(idea.team_members);
    expect(within(team).queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(problem.textContent).toContain("Anyone with an IdeaHub account can read this.");
  });

  it("shows the publication date", () => {
    render(<IdeaDetail idea={idea} />);

    const date = screen.getByText("Published 27 Oct 2026");

    expect(date.getAttribute("datetime")).toBe(
      "2026-10-27T10:00:00Z"
    );
  });

  it("keeps the line breaks the student typed", () => {
    render(<IdeaDetail idea={idea} />);

    const solution = screen.getByText(/Docking stations/);

    expect(solution.textContent).toBe(
      "Docking stations at both campuses.\nUnlock a bike with the UPM card."
    );

    expect(solution.className).toContain("whitespace-pre-line");
  });

  // IH-45: Non-owners must not see Delete.
  it("hides the Delete button from non-owners", () => {
    render(<IdeaDetail idea={idea} isOwner={false} />);

    expect(
      screen.queryByRole("button", { name: "Delete idea" })
    ).toBeNull();
  });

  // IH-45: Owners can see Delete.
  it("shows the Delete button to the owner", () => {
    render(<IdeaDetail idea={idea} isOwner={true} />);

    expect(
      screen.getByRole("button", { name: "Delete idea" })
    ).toBeTruthy();
  });

  // IH-46: Non-owners must not see Edit.
  it("hides the Edit link from non-owners", () => {
    render(<IdeaDetail idea={idea} isOwner={false} />);

    expect(
      screen.queryByRole("link", { name: "Edit idea" })
    ).toBeNull();
  });

  // IH-46: Owners can see Edit.
  it("shows the Edit link to the owner", () => {
    render(<IdeaDetail idea={idea} isOwner={true} />);

    const editLink = screen.getByRole("link", {
      name: "Edit idea",
    });

    expect(editLink.getAttribute("href")).toBe(
      `/ideas/${idea.id}/edit`
    );
  });

  it("shows the investor when they contacted the team", () => {
    render(<IdeaDetail idea={idea} contactedOn="2026-11-28T10:00:00Z" />);
    const badge = screen.getByText(/Team contacted/);

    expect(badge.textContent).toBe("Team contacted · 28 Nov 2026");
    expect(badge.querySelector("time")?.getAttribute("datetime")).toBe("2026-11-28T10:00:00Z");
  });

  it("shows no contacted badge before any request", () => {
    render(<IdeaDetail idea={idea} />);

    expect(screen.queryByText(/Team contacted/)).toBeNull();
  });
});

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IdeaList } from "@/app/ideas/ideaList";
import type { IdeaSummary } from "@/lib/ideas/ideas";

afterEach(cleanup);

const ideas: IdeaSummary[] = [
  {
    id: "00000000-0000-4000-8000-000000000002",
    title: "Study room finder",
    pitch: "See which UPM study rooms are free right now.",
    created_at: "2026-10-29T10:00:00Z",
    sector: null,
    stage: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Campus bike share",
    pitch: "Borrow a bike between Montegancedo and Ciudad Universitaria.",
    created_at: "2026-10-27T10:00:00Z",
    sector: null,
    stage: null,
  },
];

describe("IdeaList", () => {
  it("marks the ideas the investor already contacted, and only those", () => {
    render(<IdeaList ideas={ideas} contactedOn={{ [ideas[1].id]: "2026-11-28T10:00:00Z" }} />);
    const items = within(screen.getByRole("list", { name: "Published ideas" })).getAllByRole("listitem");

    expect(items[0].textContent).not.toContain("Team contacted");
    expect(items[1].textContent).toContain("Team contacted");
  });

  it("keeps the contacted badge on the right even without a sector or stage", () => {
    render(<IdeaList ideas={[ideas[0]]} contactedOn={{ [ideas[0].id]: "2026-11-28T10:00:00Z" }} />);

    expect(screen.getByText("Team contacted").closest("span.ml-auto")).not.toBeNull();
  });

  it("shows no contacted badge to someone who contacted nobody", () => {
    render(<IdeaList ideas={ideas} />);

    expect(screen.queryByText("Team contacted")).toBeNull();
  });

  // IH-14
  it("shows the sector and stage above the title, and nothing for ideas without them", () => {
    render(<IdeaList ideas={[{ ...ideas[0], sector: "software_ai", stage: "mvp" }, ideas[1]]} />);
    const items = within(screen.getByRole("list", { name: "Published ideas" })).getAllByRole("listitem");

    expect(items[0].textContent).toContain("Software & AI · MVP");
    expect(items[1].textContent).not.toContain("·");
  });

  // IH-117
  it("shows each idea's sector icon instead of the title's first letter", () => {
    render(<IdeaList ideas={[{ ...ideas[0], sector: "health" }, { ...ideas[1], sector: "mobility" }]} />);
    const items = within(screen.getByRole("list", { name: "Published ideas" })).getAllByRole("listitem");

    expect(items[0].querySelector("[data-sector-icon]")?.getAttribute("data-sector-icon")).toBe("health");
    expect(items[1].querySelector("[data-sector-icon]")?.getAttribute("data-sector-icon")).toBe("mobility");
    expect(items[0].textContent).not.toMatch(/^S/);
  });

  it("shows a neutral icon for ideas without a sector", () => {
    render(<IdeaList ideas={[ideas[0]]} />);

    expect(document.querySelector("[data-sector-icon]")?.getAttribute("data-sector-icon")).toBe("other");
  });

  it("says no ideas match, with a way out, when a search finds nothing", () => {
    render(<IdeaList ideas={[]} filtering />);

    expect(screen.getByRole("status").textContent).toContain("No ideas match");
    expect(screen.getByRole("link", { name: "Clear search and filters" }).getAttribute("href")).toBe("/");
    expect(screen.queryByText("No ideas yet")).toBeNull();
  });

  // IH-72: every author published with a UPM email, so every card says so.
  it("shows a UPM student badge on every idea", () => {
    render(<IdeaList ideas={ideas} />);
    const items = within(screen.getByRole("list", { name: "Published ideas" })).getAllByRole("listitem");

    for (const item of items) {
      expect(within(item).getByText("UPM student")).toBeTruthy();
    }
  });

  it("shows title, pitch and date for each idea, in the order given", () => {
    render(<IdeaList ideas={ideas} />);
    const items = within(screen.getByRole("list", { name: "Published ideas" })).getAllByRole("listitem");

    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole("heading").textContent).toBe("Study room finder");
    expect(items[0].textContent).toContain("See which UPM study rooms are free right now.");
    expect(items[0].textContent).toContain("29 Oct 2026");
    expect(within(items[1]).getByRole("heading").textContent).toBe("Campus bike share");
  });

  it("links each idea to its page", () => {
    render(<IdeaList ideas={ideas} />);

    expect(screen.getByRole("link", { name: /Campus bike share/ }).getAttribute("href")).toBe(
      "/ideas/00000000-0000-4000-8000-000000000001",
    );
  });

  it("shows an empty state when there are no ideas", () => {
    render(<IdeaList ideas={[]} />);

    expect(screen.getByRole("status").textContent).toContain("No ideas yet");
    expect(screen.queryByRole("list")).toBeNull();
  });
});

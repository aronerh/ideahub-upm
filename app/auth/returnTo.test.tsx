import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthSwitchLink, ReturnToField } from "@/app/auth/returnTo";

// IH-88: the sign-in and sign-up pages keep ?next (IH-87).

const search = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => search.params }));

afterEach(() => {
  cleanup();
  search.params = new URLSearchParams();
});

function openWith(query: string) {
  search.params = new URLSearchParams(query);
}

describe("ReturnToField", () => {
  it("posts the idea back with the form", () => {
    openWith("next=%2Fideas%2F1");
    const { container } = render(<form><ReturnToField /></form>);

    expect(container.querySelector('input[type="hidden"][name="next"]')?.getAttribute("value")).toBe("/ideas/1");
  });

  it("posts nothing without a next, or with one on another website", () => {
    const { container, rerender } = render(<form><ReturnToField /></form>);
    expect(container.querySelector('input[name="next"]')).toBeNull();

    openWith("next=%2F%2Fevil.example");
    rerender(<form><ReturnToField /></form>);
    expect(container.querySelector('input[name="next"]')).toBeNull();
  });
});

describe("AuthSwitchLink", () => {
  it("keeps the idea when switching between sign in and sign up", () => {
    openWith("next=%2Fideas%2F1");
    render(<AuthSwitchLink href="/sign-up">Create an account</AuthSwitchLink>);

    expect(screen.getByRole("link", { name: "Create an account" }).getAttribute("href")).toBe(
      "/sign-up?next=%2Fideas%2F1",
    );
  });

  it("is a plain link without a safe next", () => {
    openWith("next=https%3A%2F%2Fevil.example");
    render(<AuthSwitchLink href="/sign-in">Sign in</AuthSwitchLink>);

    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/sign-in");
  });
});

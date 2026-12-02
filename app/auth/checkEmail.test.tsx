import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CheckEmail } from "@/app/auth/checkEmail";

// IH-113 (ES3 finding): after signing up from an idea, the page says confirming brings them back to it.

afterEach(cleanup);

describe("CheckEmail", () => {
  it("names the idea the user will come back to", () => {
    render(<CheckEmail email="bob@gmail.com" returnsAfterConfirm returnToIdeaTitle="Campus bike share" />);

    expect(screen.getByRole("status").textContent).toContain(
      "After confirming, you’ll be back on “Campus bike share”.",
    );
  });

  it("still says they'll come back when the title isn't known", () => {
    render(<CheckEmail email="bob@gmail.com" returnsAfterConfirm />);

    expect(screen.getByRole("status").textContent).toContain("After confirming, you’ll be back where you left off.");
  });

  it("says nothing about coming back for a sign-up that didn't start from an idea", () => {
    render(<CheckEmail email="ana@alumnos.upm.es" />);

    expect(screen.getByRole("status").textContent).toContain("ana@alumnos.upm.es");
    expect(screen.getByRole("status").textContent).not.toContain("After confirming");
  });
});

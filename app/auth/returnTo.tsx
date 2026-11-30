"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { safeReturnPath, withReturnTo } from "@/lib/auth/returnTo";

// IH-87: reading ?next needs a Suspense boundary (cacheComponents); without it the page still
// prerenders and the form works, it just goes to the default page afterwards.

// Posts ?next back with the sign-in or sign-up form.
export function ReturnToField() {
  return (
    <Suspense fallback={null}>
      <ReturnToInput />
    </Suspense>
  );
}

function ReturnToInput() {
  const next = safeReturnPath(useSearchParams().get("next"));
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

// The link between the sign-in and sign-up pages, keeping ?next.
export function AuthSwitchLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Suspense fallback={<SwitchLink href={href}>{children}</SwitchLink>}>
      <SwitchLinkWithReturnTo href={href}>{children}</SwitchLinkWithReturnTo>
    </Suspense>
  );
}

function SwitchLinkWithReturnTo({ href, children }: { href: string; children: ReactNode }) {
  const next = useSearchParams().get("next");
  return <SwitchLink href={withReturnTo(href, next)}>{children}</SwitchLink>;
}

function SwitchLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-accent hover:underline">
      {children}
    </Link>
  );
}

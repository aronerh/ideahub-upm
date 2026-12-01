// IH-87 (story IH-66): where to send the user after signing in or signing up.
// Links carry it as ?next=/ideas/<id>; the sign-in and sign-up forms post it back as "next".

// Holds next while a new account waits for its confirmation email (read by /auth/confirm).
export const returnToCookie = "return_to";

// Browsers drop tabs and newlines and read "\" as "/", so "/\t/evil.com" would become "//evil.com".
const unsafeCharacters = /[\u0000-\u001f\u007f\\]/;

// Only a path on this site: "/ideas/1" is fine, "//evil.com" or "https://evil.com" is not.
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  if (unsafeCharacters.test(value)) return null;
  return value;
}

// "/sign-in" with next attached, or unchanged when there's no safe next.
export function withReturnTo(path: string, next: unknown): string {
  const safeNext = safeReturnPath(next);
  return safeNext ? `${path}?next=${encodeURIComponent(safeNext)}` : path;
}

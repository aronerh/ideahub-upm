"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authErrorMessage } from "@/lib/auth/authErrors";
import { returnToCookie, safeReturnPath } from "@/lib/auth/returnTo";
import {
  minPasswordLength,
  parseCredentials,
  type FieldErrors,
} from "@/lib/auth/credentials";
import { isIdeaId } from "@/lib/ideas/ideas";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  email?: string;
  fieldErrors?: FieldErrors;
  formError?: string;
  confirmationSentTo?: string;
  // IH-113: the confirmation link brings the user back where they signed up from (IH-87), so the
  // check-email page says so. The idea's title when they came from one we can name.
  returnsAfterConfirm?: boolean;
  returnToIdeaTitle?: string;
};

export async function signUp(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { email, password, fieldErrors } = parseCredentials(
    formData,
    minPasswordLength,
  );
  if (fieldErrors) {
    return { email, fieldErrors };
  }

  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? undefined;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: origin },
  });
  if (error) {
    return { email, formError: authErrorMessage(error.code) };
  }

  // IH-87: back to the idea the user came from, if any.
  const next = safeReturnPath(formData.get("next"));

  // IH-87: /auth/confirm reads it when the user opens the confirmation link in this browser.
  // A sign-up without next clears it, so an older, unconfirmed sign-up can't send this one to its idea.
  const cookieStore = await cookies();

  // A session means email confirmation is off, so the user is already signed in.
  // IH-53: otherwise go straight to the publish form, the reason most students sign up.
  if (data.session) {
    cookieStore.delete(returnToCookie);
    redirect(next ?? "/ideas/new");
  }

  if (next) {
    cookieStore.set(returnToCookie, next, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  } else {
    cookieStore.delete(returnToCookie);
    return { confirmationSentTo: email };
  }

  // IH-113: name the idea on the check-email page. Anyone can read a title, so a visitor's client
  // can look it up; if that fails, the page still says they'll come back.
  const ideaId = next.match(/^\/ideas\/([^/?#]+)$/)?.[1];
  let returnToIdeaTitle: string | undefined;
  if (ideaId && isIdeaId(ideaId)) {
    const { data: idea } = await supabase.from("ideas").select("title").eq("id", ideaId).maybeSingle();
    returnToIdeaTitle = idea?.title ?? undefined;
  }
  return { confirmationSentTo: email, returnsAfterConfirm: true, returnToIdeaTitle };
}

export async function signIn(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { email, password, fieldErrors } = parseCredentials(formData);
  if (fieldErrors) {
    return { email, fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { email, formError: authErrorMessage(error.code) };
  }

  // IH-87: back to the idea the user came from, if any.
  redirect(safeReturnPath(formData.get("next")) ?? "/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

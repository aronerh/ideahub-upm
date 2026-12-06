import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { isUpmEmail } from "@/lib/auth/emailDomain";
import { returnToCookie, safeReturnPath } from "@/lib/auth/returnTo";
import { createClient } from "@/lib/supabase/server";

// The confirmation email links here (see the Supabase email template in the PR description).
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      // IH-87: back to the idea the user signed up from (saved by signUp), once.
      const cookieStore = await cookies();
      const next = safeReturnPath(cookieStore.get(returnToCookie)?.value);
      cookieStore.delete(returnToCookie);
      // IH-53: without an idea to go back to, a UPM student goes to the publish form, the reason most
      // students sign up. Other accounts (investors) go to the ideas list, never to a form they can't use.
      const email = data.user?.email;
      redirect(next ?? (email && isUpmEmail(email) ? "/ideas/new" : "/"));
    }
  }

  redirect("/auth/error");
}

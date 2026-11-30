import type { Metadata } from "next";
import { signUp } from "@/app/auth/actions";
import { AuthForm } from "@/app/auth/authForm";
import { AuthShell } from "@/app/auth/authShell";
import { AuthSwitchLink } from "@/app/auth/returnTo";
import { allowedEmailList } from "@/lib/auth/emailDomain";

export const metadata: Metadata = { title: "Sign up · IdeaHub UPM" };

export default function SignUpPage() {
  return (
    <AuthShell
      tagline="Where UPM ideas meet investors"
      subline="Publish your idea in under 5 minutes."
    >
      <AuthForm
        action={signUp}
        title="Create your account"
        subtitle={`Anyone can browse ideas without an account. To publish your own, sign up with a UPM email: ${allowedEmailList}.`}
        submitLabel="Create account"
        passwordAutoComplete="new-password"
        footer={
          <>
            Already have an account?{" "}
            <AuthSwitchLink href="/sign-in">Sign in</AuthSwitchLink>
          </>
        }
      />
    </AuthShell>
  );
}

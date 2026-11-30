import type { Metadata } from "next";
import { signIn } from "@/app/auth/actions";
import { AuthForm } from "@/app/auth/authForm";
import { AuthShell } from "@/app/auth/authShell";
import { AuthSwitchLink } from "@/app/auth/returnTo";

export const metadata: Metadata = { title: "Sign in · IdeaHub UPM" };

export default function SignInPage() {
  return (
    <AuthShell tagline="Welcome back" subline="Pick up where you left off.">
      <AuthForm
        action={signIn}
        title="Sign in"
        submitLabel="Sign in"
        passwordAutoComplete="current-password"
        footer={
          <>
            New here?{" "}
            <AuthSwitchLink href="/sign-up">Create an account</AuthSwitchLink>
          </>
        }
      />
    </AuthShell>
  );
}

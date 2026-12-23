"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { PublicOnlyGuard } from "@/components/auth/auth-guards";
import { Icon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { isValidEmail } from "@/lib/auth-validation";

function ForgotPasswordContent() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setEmailError("");
    setRequestError("");
    if (!isValidEmail(email)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      const result = await authClient.requestPasswordReset({
        email: email.trim().toLowerCase(),
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (result.error) {
        setRequestError(result.error.message ?? "Unable to send reset instructions right now.");
        return;
      }
      // BetterAuth always answers with a generic message so the response never
      // reveals whether the address exists. Show the confirmation view.
      setConfirmed(true);
    } catch {
      setRequestError("Unable to send reset instructions right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageShell
      image="recovery"
      eyebrow="ACCOUNT RECOVERY"
      title="Back to your harvest in moments."
      description="We keep your account secure so your seasonal pre-orders and farm connections stay protected."
    >
      <Link href="/login" className="inline-flex items-center gap-1.5 self-start font-label text-label-md text-on-surface-variant hover:text-primary">
        <Icon name="arrow_back" className="h-[18px] w-[18px]" /> Back to Login
      </Link>
      {confirmed ? (
        <section className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-7">
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">RESET LINK SENT</span>
            <div className="flex items-center gap-2.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Icon name="check_circle" className="h-6 w-6" />
              </span>
              <h1 className="font-headline text-headline-lg text-on-surface">Check your inbox</h1>
            </div>
            <p className="text-body-md text-on-surface-variant">If an account exists for {email}, we&apos;ve sent password reset instructions. Please check your inbox and spam folder.</p>
          </div>
          <div className="flex items-start gap-2.5 rounded border border-outline-variant bg-surface-container-low p-3.5">
            <Icon name="schedule" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" />
            <p className="font-body text-body-sm text-on-surface-variant">For your security, the reset link will expire in 30 minutes.</p>
          </div>
          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <Link href="/login" className="flex h-12 flex-1 items-center justify-center rounded bg-primary text-label-lg text-on-primary transition-colors">Back to Login</Link>
            <button type="button" onClick={() => setConfirmed(false)} className="flex h-12 flex-1 items-center justify-center rounded border border-outline-variant text-label-lg text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer">Try another email</button>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Forgot your password?</h1>
            <p className="text-body-md text-on-surface-variant">Enter your registered email address to request a secure reset link.</p>
          </div>
          {requestError ? (
            <div role="alert" className="flex items-start justify-between gap-3 rounded border border-error/30 bg-error/10 p-3.5 text-body-sm text-error">
              <span>{requestError}</span>
              <button type="button" onClick={() => void submit()} className="shrink-0 font-label text-label-sm uppercase underline">Retry</button>
            </div>
          ) : null}
          <form onSubmit={submit} noValidate className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-6">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="forgot-email" className="font-label text-label-md">Email address</label>
              <input id="forgot-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="Enter your registered email" className="h-12 rounded border border-outline-variant px-4" aria-invalid={Boolean(emailError)} />
              {emailError ? <p className="text-body-sm text-error">{emailError}</p> : null}
            </div>
            <button type="submit" disabled={loading} className="h-12 rounded bg-primary text-label-lg text-on-primary disabled:opacity-60">{loading ? "Sending..." : "Send Reset Link"}</button>
          </form>
          <p className="text-center text-body-sm text-on-surface-variant">Remembered your password? <Link href="/login" className="font-bold text-primary underline underline-offset-2">Back to Login</Link></p>
        </section>
      )}
    </AuthPageShell>
  );
}

export default function ForgotPasswordPage() {
  return <PublicOnlyGuard><ForgotPasswordContent /></PublicOnlyGuard>;
}

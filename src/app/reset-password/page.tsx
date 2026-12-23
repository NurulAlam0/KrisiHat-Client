"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { PublicOnlyGuard } from "@/components/auth/auth-guards";
import { Icon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { isValidPassword } from "@/lib/auth-validation";

function ResetPasswordContent() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [invalidToken, setInvalidToken] = useState(!token);

  const requirements = [
    ["8 or more characters", password.length >= 8],
    ["Uppercase letter", /[A-Z]/.test(password)],
    ["Lowercase letter", /[a-z]/.test(password)],
    ["Number", /\d/.test(password)],
    ["Special character", /[^A-Za-z0-9\s]/.test(password)],
  ] as const;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError("");
    setApiError("");
    if (!isValidPassword(password)) {
      setFieldError("Your password does not meet all requirements.");
      return;
    }
    if (password !== confirmation) {
      setFieldError("Passwords do not match.");
      return;
    }
    if (!token) {
      setInvalidToken(true);
      return;
    }
    setLoading(true);
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) {
        const message = result.error.message ?? "";
        if (/expired|invalid|used|token/i.test(message)) setInvalidToken(true);
        else setApiError(message || "Unable to reset your password. Please try again.");
        return;
      }
      if (!result.data?.status) {
        setApiError("Password reset could not be completed.");
        return;
      }
      setSuccess(true);
    } catch {
      setApiError("Unable to reset your password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageShell
      image="recovery"
      eyebrow="ACCOUNT RECOVERY"
      title="Protect your account."
      description="Choose a strong new password to keep your account and harvest reservations secure."
    >
      {invalidToken ? (
        <section className="flex flex-col gap-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
            <Icon name="lock" className="h-6 w-6" />
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">This reset link is invalid or has expired</h1>
          <p className="text-body-md text-on-surface-variant">For your security, password reset links expire after 30 minutes and can only be used once. Request a new link to continue.</p>
          <Link href="/forgot-password" className="flex h-12 items-center justify-center rounded bg-primary text-label-lg text-on-primary">Request a New Link</Link>
          <Link href="/login" className="flex h-12 items-center justify-center rounded border border-outline-variant text-label-lg text-on-surface">Back to Login</Link>
        </section>
      ) : success ? (
        <section className="flex flex-col gap-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="verified" className="h-6 w-6" />
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">Password reset successful</h1>
          <p className="text-body-md text-on-surface-variant">Your password has been updated. You can now sign in with your new credentials.</p>
          <button type="button" onClick={() => router.replace("/login")} className="h-12 rounded bg-primary text-label-lg text-on-primary">Go to Login</button>
        </section>
      ) : (
        <section className="flex flex-col gap-6">
          <Link href="/login" className="inline-flex items-center gap-1.5 self-start font-label text-label-md text-on-surface-variant hover:text-primary">
            <Icon name="arrow_back" className="h-[18px] w-[18px]" /> Back to Login
          </Link>
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Reset your password</h1>
            <p className="text-body-md text-on-surface-variant">Choose a new password for your KrishiHaat account.</p>
          </div>
          {(fieldError || apiError) ? <div role="alert" className="rounded border border-error/30 bg-error/10 p-3.5 text-body-sm text-error">{fieldError || apiError}</div> : null}
          <form onSubmit={submit} noValidate className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-6">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-password" className="font-label text-label-md">New password</label>
              <div className="relative">
                <input id="reset-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="h-12 w-full rounded border border-outline-variant px-4 pr-12" />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-on-surface-variant"><Icon name={showPassword ? "visibility_off" : "visibility"} /></button>
              </div>
            </div>
            <ul className="grid grid-cols-1 gap-1 text-body-sm sm:grid-cols-2">
              {requirements.map(([label, met]) => <li key={label} className={met ? "text-success" : "text-on-surface-variant"}>{met ? "✓" : "○"} {label}</li>)}
            </ul>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-confirm" className="font-label text-label-md">Confirm password</label>
              <div className="relative">
                <input id="reset-confirm" type={showConfirmation ? "text" : "password"} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" className="h-12 w-full rounded border border-outline-variant px-4 pr-12" />
                <button type="button" onClick={() => setShowConfirmation((value) => !value)} aria-label={showConfirmation ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-on-surface-variant"><Icon name={showConfirmation ? "visibility_off" : "visibility"} /></button>
              </div>
              {confirmation && confirmation !== password ? <p className="text-body-sm text-error">Passwords do not match.</p> : null}
            </div>
            <button type="submit" disabled={loading} className="h-12 rounded bg-primary text-label-lg text-on-primary disabled:opacity-60">{loading ? "Resetting..." : "Reset Password"}</button>
          </form>
        </section>
      )}
    </AuthPageShell>
  );
}

export default function ResetPasswordPage() {
  return <PublicOnlyGuard><ResetPasswordContent /></PublicOnlyGuard>;
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { PublicOnlyGuard } from "@/components/auth/auth-guards";
import { Icon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { getRoleLandingUrl, getSafeReturnUrl } from "@/lib/auth-route";
import { isValidEmail } from "@/lib/auth-validation";
import { useToast } from "@/components/ui/toast";
import { useTranslation } from "@/i18n/use-translation";

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError("");
    setPasswordError("");
    setApiError("");
    let valid = true;
    if (!isValidEmail(email)) {
      setEmailError(t("auth.enterValidEmail"));
      valid = false;
    }
    if (!password) {
      setPasswordError(t("auth.passwordIsRequired"));
      valid = false;
    }
    if (!valid) return;

    setLoading(true);
    try {
      const result = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
        rememberMe: remember,
      });
      if (result.error) {
        setApiError(result.error.message ?? t("auth.unableToSignIn"));
        toast({ variant: "error", title: t("auth.signInFailed"), description: result.error.message ?? t("profile.pleaseTryAgain") });
        return;
      }
      if (!result.data) {
        setApiError(t("auth.signInCouldNotBeCompleted"));
        toast({ variant: "error", title: t("auth.signInFailed"), description: t("profile.pleaseTryAgain") });
        return;
      }
      const session = await authClient.getSession();
      const role = session.data?.user.role;
      const safeReturn = getSafeReturnUrl(params.get("returnTo"));
      router.replace(safeReturn ?? getRoleLandingUrl(role));
      router.refresh();
      toast({ variant: "success", title: t("auth.welcomeBackShort"), description: t("auth.youAreNowSignedIn") });
    } catch {
      setApiError(t("auth.unableToSignIn"));
      toast({ variant: "error", title: t("auth.signInFailed"), description: t("auth.unableToSignIn") });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageShell
      image="login"
      eyebrow={t("auth.welcomeBack")}
      title={t("auth.goodToSeeYouAgain")}
      description={t("auth.reconnectWithFreshHarvests")}
    >
      <Link href="/" className="inline-flex items-center gap-1.5 self-start font-label text-label-md text-on-surface-variant hover:text-primary">
        <Icon name="arrow_back" className="h-[18px] w-[18px]" />
        {t("backToKrishiHaat")}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">{t("auth.signInToKrishiHaat")}</h1>
        <p className="font-body text-body-md text-on-surface-variant">{t("auth.accessYourAccount")}</p>
      </div>
      {apiError ? (
        <div role="alert" className="flex items-start gap-2.5 rounded border border-error/30 bg-error/10 p-3.5 text-error">
          <Icon name="error_outline" className="mt-0.5 h-[18px] w-[18px]" />
          <span>{apiError}</span>
        </div>
      ) : null}
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="font-label text-label-md">{t("auth.emailAddress")}</label>
          <input id="login-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-12 w-full rounded border border-outline-variant bg-surface-container-lowest px-4 outline-none focus:border-primary" aria-invalid={Boolean(emailError)} />
          {emailError ? <p className="text-body-sm text-error">{emailError}</p> : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-password" className="font-label text-label-md">{t("auth.password")}</label>
          <div className="relative">
            <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t("auth.enterYourPassword")} className="h-12 w-full rounded border border-outline-variant bg-surface-container-lowest px-4 pr-12 outline-none focus:border-primary" aria-invalid={Boolean(passwordError)} />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")} aria-pressed={showPassword} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-on-surface-variant">
              <Icon name={showPassword ? "visibility_off" : "visibility"} className="h-5 w-5" />
            </button>
          </div>
          {passwordError ? <p className="text-body-sm text-error">{passwordError}</p> : null}
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="h-4 w-4 rounded" />
            <span className="text-body-sm text-on-surface-variant">{t("auth.rememberMe")}</span>
          </label>
          <Link href="/forgot-password" className="text-body-sm font-bold text-primary underline underline-offset-2">{t("auth.forgotPassword")}</Link>
        </div>
        <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center rounded bg-primary text-label-lg text-on-primary hover:bg-secondary disabled:opacity-60">
          {loading ? <><span className="h-5 w-5 animate-spin rounded-full border-2 border-on-primary/30 border-t-on-primary" /> {t("auth.signingIn")}</> : t("auth.signIn")}
        </button>
        {typeof window !== "undefined" && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 text-body-sm text-on-surface-variant" aria-hidden="true">
              <span className="h-px flex-1 bg-outline-variant" />
              <span>or</span>
              <span className="h-px flex-1 bg-outline-variant" />
            </div>
            <button
              type="button"
              onClick={() =>
                void authClient.signIn.social({ provider: "google" })
              }
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 font-label text-label-lg text-on-surface shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-container/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path fill="#4285F4" d="M21.35 12.18c0-.64-.06-1.25-.16-1.84H12v3.48h5.25a4.49 4.49 0 0 1-1.95 2.95v2.42h3.16c1.85-1.7 2.89-4.21 2.89-7.01Z" />
                <path fill="#34A853" d="M12 21.75c2.64 0 4.85-.87 6.46-2.36l-3.16-2.42c-.88.59-2 .94-3.3.94-2.53 0-4.68-1.71-5.45-4.01H3.28v2.5A9.75 9.75 0 0 0 12 21.75Z" />
                <path fill="#FBBC05" d="M6.55 13.9A5.86 5.86 0 0 1 6.24 12c0-.66.11-1.31.31-1.9v-2.5H3.28A9.75 9.75 0 0 0 2.25 12c0 1.57.38 3.06 1.03 4.4l3.27-2.5Z" />
                <path fill="#EA4335" d="M12 6.09c1.44 0 2.72.49 3.73 1.46l2.8-2.8A9.35 9.35 0 0 0 12 2.25a9.75 9.75 0 0 0-8.72 5.35l3.27 2.5C7.32 7.8 9.47 6.09 12 6.09Z" />
              </svg>
              Continue with Google
            </button>
          </div>
        ) : null}
      </form>
      <p className="text-center text-body-sm text-on-surface-variant">{t("dontHaveAccount")} <Link href="/register" className="font-bold text-primary underline underline-offset-2">{t("createAccountLink")}</Link></p>
    </AuthPageShell>
  );
}

export default function LoginPage() {
  return <PublicOnlyGuard><LoginContent /></PublicOnlyGuard>;
}

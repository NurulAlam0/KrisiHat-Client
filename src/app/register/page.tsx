"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { PublicOnlyGuard } from "@/components/auth/auth-guards";
import { Icon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { getRoleLandingUrl } from "@/lib/auth-route";
import { BANGLADESH_DISTRICTS, isValidEmail, isValidPassword, isValidBdPhone, validateRegistrationInput, RegistrationValidationError } from "@/lib/auth-validation";
import { useToast } from "@/components/ui/toast";

function RegisterContent() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"user" | "operator">("user");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [farmName, setFarmName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const requirements = [
    ["8 or more characters", password.length >= 8],
    ["Uppercase letter", /[A-Z]/.test(password)],
    ["Lowercase letter", /[a-z]/.test(password)],
    ["Number", /\d/.test(password)],
    ["Special character", /[^A-Za-z0-9\s]/.test(password)],
  ] as const;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFieldError("");
    if (!isValidEmail(email)) {
      setFieldError("Please enter a valid email address.");
      return;
    }
    if (!isValidBdPhone(phone)) {
      setFieldError("Enter a valid Bangladesh mobile number.");
      return;
    }
    if (!district) {
      setFieldError("Please select your district.");
      return;
    }
    if (password !== confirmation) {
      setFieldError("Passwords do not match.");
      return;
    }
    if (!isValidPassword(password)) {
      setFieldError("Your password does not meet all requirements.");
      return;
    }
    try {
      const validated = validateRegistrationInput({
        name, email, password, phone, district, role,
        ...(role === "operator" ? { farmName } : {}),
      });
      setLoading(true);
      const result = await authClient.signUp.email(validated);
      if (result.error) {
        setError(result.error.message ?? "Registration could not be completed.");
        toast({ variant: "error", title: "Registration failed", description: result.error.message ?? "Please try again." });
        return;
      }
      if (!result.data) {
        setError("Registration could not be completed.");
        toast({ variant: "error", title: "Registration failed", description: "Please try again." });
        return;
      }
      const session = await authClient.getSession();
      router.replace(getRoleLandingUrl(session.data?.user.role));
      router.refresh();
      toast({ variant: "success", title: "Account created", description: "Welcome to KrishiHaat!" });
    } catch (caught) {
      if (caught instanceof RegistrationValidationError) setFieldError(caught.message);
      else {
        setError("Unable to create your account. Please try again.");
        toast({ variant: "error", title: "Registration failed", description: "Unable to create your account. Please try again." });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageShell
      image="register"
      eyebrow="JOIN KRISHIHAAT"
      title="Fresh produce starts with people."
      description="Create a Buyer or Farming Operator account and connect directly with local harvests."
    >
      <Link href="/" className="inline-flex items-center gap-1.5 self-start font-label text-label-md text-on-surface-variant hover:text-primary">
        <Icon name="arrow_back" className="h-[18px] w-[18px]" /> Back to KrishiHaat
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Create your account</h1>
        <p className="text-body-md text-on-surface-variant">Join buyers and verified local farming partners.</p>
      </div>
      {(error || fieldError) ? <div role="alert" className="rounded border border-error/30 bg-error/10 p-3.5 text-body-sm text-error">{error || fieldError}</div> : null}
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="register-name" className="font-label text-label-md">Full name</label>
          <input id="register-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="h-12 rounded border border-outline-variant bg-surface-container-lowest px-4" />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="register-email" className="font-label text-label-md">Email address</label>
          <input id="register-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="h-12 rounded border border-outline-variant bg-surface-container-lowest px-4" />
        </div>
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="font-label text-label-md">Account type</legend>
          <div className="grid grid-cols-2 gap-3">
            {(["user", "operator"] as const).map((option) => (
              <label key={option} className={`flex min-h-12 cursor-pointer items-center justify-center rounded border px-3 text-label-md ${role === option ? "border-primary bg-primary-container text-on-primary-container" : "border-outline-variant"}`}>
                <input type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} className="sr-only" />
                {option === "user" ? "Buyer" : "Operator"}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="register-phone" className="font-label text-label-md">Mobile number</label>
          <input id="register-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="01712345678" autoComplete="tel" className="h-12 rounded border border-outline-variant bg-surface-container-lowest px-4" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="register-district" className="font-label text-label-md">District</label>
          <select id="register-district" value={district} onChange={(event) => setDistrict(event.target.value)} className="h-12 rounded border border-outline-variant bg-surface-container-lowest px-3">
            <option value="">Select district</option>
            {BANGLADESH_DISTRICTS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        {role === "operator" ? (
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="register-farm" className="font-label text-label-md">Farm or group name</label>
            <input id="register-farm" value={farmName} onChange={(event) => setFarmName(event.target.value)} className="h-12 rounded border border-outline-variant bg-surface-container-lowest px-4" />
            <p className="text-body-sm text-on-surface-variant">Operator accounts remain pending verification.</p>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="register-password" className="font-label text-label-md">Password</label>
          <div className="relative">
            <input id="register-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="h-12 w-full rounded border border-outline-variant bg-surface-container-lowest px-4 pr-12" />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-on-surface-variant"><Icon name={showPassword ? "visibility_off" : "visibility"} /></button>
          </div>
          <ul className="grid grid-cols-1 gap-1 pt-1 text-body-sm sm:grid-cols-2">
            {requirements.map(([label, met]) => <li key={label} className={met ? "text-success" : "text-on-surface-variant"}>{met ? "✓" : "○"} {label}</li>)}
          </ul>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="register-confirm" className="font-label text-label-md">Confirm password</label>
          <div className="relative">
            <input id="register-confirm" type={showConfirmation ? "text" : "password"} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" className="h-12 w-full rounded border border-outline-variant bg-surface-container-lowest px-4 pr-12" />
            <button type="button" onClick={() => setShowConfirmation((value) => !value)} aria-label={showConfirmation ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-on-surface-variant"><Icon name={showConfirmation ? "visibility_off" : "visibility"} /></button>
          </div>
          {confirmation && confirmation !== password ? <p className="text-body-sm text-error">Passwords do not match.</p> : null}
        </div>
        <button type="submit" disabled={loading} className="h-12 rounded bg-primary font-label text-label-lg text-on-primary disabled:opacity-60 sm:col-span-2">{loading ? "Creating account..." : "Create Account"}</button>
      </form>
      <p className="text-center text-body-sm text-on-surface-variant">Already have an account? <Link href="/login" className="font-bold text-primary underline underline-offset-2">Sign in</Link></p>
    </AuthPageShell>
  );
}

export default function RegisterPage() {
  return <PublicOnlyGuard><RegisterContent /></PublicOnlyGuard>;
}

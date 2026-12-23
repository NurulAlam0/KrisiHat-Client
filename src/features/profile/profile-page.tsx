"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { AuthenticatedGuard, AuthLoadingView } from "@/components/auth/auth-guards";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { BANGLADESH_DISTRICTS } from "@/lib/auth-validation";
import { protectedApiRequest } from "@/lib/api-client";
import {
  isAcceptedImageSize,
  isAcceptedImageType,
  MAX_IMAGE_BYTES,
  parseUploadedUrl,
  readFileAsDataUrl,
} from "@/lib/image-upload";
import { useAuthSession } from "@/providers/auth-provider";
import { buildProfileUpdateBody, profileUpdateChanged, type ProfileUpdateBody } from "./profile-contract";
import { useToast } from "@/components/ui/toast";

export function ProfilePage() {
  return (
    <AuthenticatedGuard>
      <ProfileContent />
    </AuthenticatedGuard>
  );
}

function ProfileContent() {
  const session = useAuthSession();
  const initialSessionUser = session.data?.user as Record<string, unknown> | undefined;
  const initialDraft = {
    name: typeof initialSessionUser?.name === "string" ? initialSessionUser.name : "",
    phone: typeof initialSessionUser?.phone === "string" ? initialSessionUser.phone : "",
    district: typeof initialSessionUser?.district === "string" ? initialSessionUser.district : "",
    address: typeof initialSessionUser?.address === "string" ? initialSessionUser.address : "",
    farmName: typeof initialSessionUser?.farmName === "string" ? initialSessionUser.farmName : "",
  };
  const [draft, setDraft] = useState(initialDraft);
  const [original, setOriginal] = useState<ProfileUpdateBody | null>({
    name: initialDraft.name,
    ...(initialDraft.phone ? { phone: initialDraft.phone } : {}),
    ...(initialDraft.district ? { district: initialDraft.district } : {}),
    ...(initialDraft.address ? { address: initialDraft.address } : {}),
    ...(initialDraft.farmName ? { farmName: initialDraft.farmName } : {}),
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();


  if (session.isPending) return <AuthLoadingView />;
  if (!session.data) return <AuthLoadingView />;

  const role = session.data.user.role === "operator" || session.data.user.role === "admin"
    ? session.data.user.role
    : "user";
  const email = session.data.user.email;
  const name = draft.name.trim() || "KrishiHaat User";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "KH";
  const photo = typeof initialSessionUser?.image === "string" ? initialSessionUser.image : "";
  const draftBody: ProfileUpdateBody = {
    name: draft.name,
    ...(draft.phone ? { phone: draft.phone } : {}),
    ...(draft.district ? { district: draft.district } : {}),
    ...(draft.address ? { address: draft.address } : {}),
    ...(draft.farmName ? { farmName: draft.farmName } : {}),
  };
  const changed = original !== null && profileUpdateChanged(original, draftBody);

  const discard = () => {
    if (!original) return;
    setDraft({
      name: original.name,
      phone: original.phone ?? "",
      district: original.district ?? "",
      address: original.address ?? "",
      farmName: original.farmName ?? "",
    });
    setMessage(null);
    setError(null);
  };

  const uploadPhoto = async (file: File | undefined) => {
    if (!file || photoUploading) return;
    setMessage(null);
    setError(null);
    if (!isAcceptedImageType(file.type)) {
      setError("Choose a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (!isAcceptedImageSize(file.size)) {
      setError(`Photo must be ${MAX_IMAGE_BYTES / (1024 * 1024)} MB or smaller.`);
      return;
    }
    setPhotoUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const payload = await protectedApiRequest<unknown>("uploads", {
        method: "POST",
        body: { dataUrl },
      });
      const url = parseUploadedUrl(payload);
      if (url === null) throw new Error("The server returned an incomplete upload response.");
      const result = await authClient.updateUser({ image: url });
      if (result.error) {
        throw new Error(result.error.message ?? "Unable to save the new photo.");
      }
      setFailedPhotoUrl(null);
      if (typeof session.refetch === "function") await session.refetch();
      setMessage("Profile photo updated");
      toast({ variant: "success", title: "Profile photo updated", description: "Your new photo is now visible on your profile." });
    } catch (cause) {
      const detail = cause instanceof Error && cause.message.trim() !== ""
        ? cause.message
        : "The photo could not be uploaded.";
      setError(detail);
      toast({ variant: "error", title: "Photo update failed", description: detail });
    } finally {
      setPhotoUploading(false);
      if (photoInputRef.current !== null) photoInputRef.current.value = "";
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setError(null);
    try {
      const body = buildProfileUpdateBody({ ...draft, role });
      setSaving(true);
      const result = await authClient.updateUser(body);
      if (result.error) {
        setError(result.error.message ?? "Unable to save profile changes.");
        toast({ variant: "error", title: "Profile update failed", description: result.error.message ?? "Please try again." });
        return;
      }
      if (typeof session.refetch === "function") await session.refetch();
      const updatedOriginal: ProfileUpdateBody = {
        name: body.name,
        ...(body.phone ? { phone: body.phone } : {}),
        ...(body.district ? { district: body.district } : {}),
        ...(body.address ? { address: body.address } : {}),
        ...(body.farmName ? { farmName: body.farmName } : {}),
      };
      setOriginal(updatedOriginal);
      setDraft({
        name: body.name,
        phone: body.phone ?? "",
        district: body.district ?? "",
        address: body.address ?? "",
        farmName: body.farmName ?? "",
      });
      setMessage("Profile updated successfully");
      toast({ variant: "success", title: "Profile updated", description: "Your changes have been saved." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save profile changes.");
      toast({ variant: "error", title: "Profile update failed", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = role === "operator" ? "Operator" : role === "admin" ? "Admin" : "Buyer";
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-outline-variant bg-surface-container-lowest lg:flex">
        <div className="flex h-20 items-center border-b border-outline-variant px-6">
          <Link href="/" className="flex items-center gap-3">
            <BrandLogo className="h-10" />
          </Link>
        </div>
        <nav aria-label="Dashboard Navigation" className="flex flex-1 flex-col gap-1.5 px-4 py-6">
          {role === "user" ? (
            <>
              <Link href="/dashboard/user" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="dashboard" className="h-5 w-5" />Overview</Link>
              <Link href="/dashboard/user/orders" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="shopping_bag" className="h-5 w-5" />My Orders</Link>
              <Link href="/dashboard/user/payments" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="receipt_long" className="h-5 w-5" />Payment History</Link>
            </>
          ) : role === "operator" ? (
            <>
              <Link href="/dashboard/operator" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="dashboard" className="h-5 w-5" />Overview</Link>
              <Link href="/dashboard/operator/add-batch" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="add_circle" className="h-5 w-5" />Add New Batch</Link>
              <Link href="/dashboard/operator/my-batches" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="inventory_2" className="h-5 w-5" />My Batches</Link>
            </>
          ) : (
            <>
              <Link href="/dashboard/admin" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="dashboard" className="h-5 w-5" />Overview</Link>
              <Link href="/dashboard/admin/crops" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="eco" className="h-5 w-5" />Manage Crops</Link>
              <Link href="/dashboard/admin/users" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="group" className="h-5 w-5" />Manage Users</Link>
              <Link href="/dashboard/admin/batches" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="inventory_2" className="h-5 w-5" />All Batches</Link>
              <Link href="/dashboard/admin/transactions" className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name="receipt_long" className="h-5 w-5" />Transactions</Link>
            </>
          )}
          <Link href="/dashboard/profile" aria-current="page" className="relative flex items-center gap-3 rounded bg-primary-container px-3.5 py-2.5 font-label text-label-lg text-on-primary-container">
            <span className="absolute bottom-2 left-0 top-2 w-1 rounded-r bg-primary" />
            <Icon name="person" className="h-5 w-5" />My Profile
          </Link>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest">
          <div className="mx-auto flex min-h-16 max-w-[1160px] items-center gap-3 px-page-margin py-3 lg:min-h-20 lg:px-10 lg:py-4">
            <div>
              <nav aria-label="Breadcrumb" className="font-body text-body-sm text-on-surface-variant">Dashboard / <span className="font-bold text-on-surface">My Profile</span></nav>
              <h1 className="mt-1 font-headline text-headline-md">My Profile</h1>
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
          {message ? <div role="status" className="rounded-md border border-primary/30 bg-primary-container px-4 py-3 font-body text-body-sm font-bold text-on-primary-container">{message}</div> : null}
          {error ? <div role="alert" className="rounded-md border border-error/30 bg-error/5 px-4 py-3 font-body text-body-sm text-error">{error}</div> : null}

          <section aria-label="Profile Identity" className="flex flex-col justify-between gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {photo !== "" && failedPhotoUrl !== photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- The profile photo URL is uploaded at runtime, so next/image cannot optimise it.
                <img
                  src={photo}
                  alt={`${name}'s photo`}
                  className="h-16 w-16 rounded-full object-cover"
                  onError={() => setFailedPhotoUrl(photo)}
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-headline-md text-on-primary">{initials}</span>
              )}
              <div>
                <h2 className="font-headline text-headline-sm">{name}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">{roleLabel}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={photoUploading}
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded border border-outline-variant px-4 py-2.5 font-label text-label-md text-on-surface-variant hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="upload" className="h-[18px] w-[18px]" />
              {photoUploading ? "Uploading…" : "Change Photo"}
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => void uploadPhoto(event.target.files?.[0])}
            />
          </section>

          <form onSubmit={submit} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <section className="rounded-md border border-outline-variant bg-surface-container-lowest p-6 lg:col-span-8">
              <h2 className="mb-5 font-title text-title-md">Personal Information</h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <label className="flex flex-col gap-1.5 font-label text-label-md">Full Name
                  <input required value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="h-11 rounded border border-outline-variant bg-surface px-3.5 font-body text-body-md" />
                </label>
                {role === "operator" ? (
                  <label className="flex flex-col gap-1.5 font-label text-label-md">Farm / Group Name
                    <input required value={draft.farmName} onChange={(event) => setDraft((current) => ({ ...current, farmName: event.target.value }))} className="h-11 rounded border border-outline-variant bg-surface px-3.5 font-body text-body-md" />
                  </label>
                ) : null}
                <label className="flex flex-col gap-1.5 font-label text-label-md">Phone Number
                  <input value={draft.phone} onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))} className="h-11 rounded border border-outline-variant bg-surface px-3.5 font-body text-body-md" />
                </label>
                <label className="flex flex-col gap-1.5 font-label text-label-md">District
                  <select value={draft.district} onChange={(event) => setDraft((current) => ({ ...current, district: event.target.value }))} className="h-11 rounded border border-outline-variant bg-surface px-3.5 font-body text-body-md">
                    <option value="">Select district</option>
                    {BANGLADESH_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 font-label text-label-md md:col-span-2">Address
                  <textarea rows={4} value={draft.address} onChange={(event) => setDraft((current) => ({ ...current, address: event.target.value }))} className="rounded border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md" />
                </label>
                <label className="flex flex-col gap-1.5 font-label text-label-md md:col-span-2">Email Address
                  <input readOnly value={email} className="h-11 rounded border border-outline-variant bg-surface-container px-3.5 text-on-surface-variant" />
                  <span className="font-body text-body-sm text-on-surface-variant">Email cannot be changed here.</span>
                </label>
              </div>
              <div className="mt-6 flex flex-col justify-end gap-3 border-t border-outline-variant pt-5 sm:flex-row">
                <Button type="button" variant="outline" onClick={discard} disabled={!changed || saving}>Discard Changes</Button>
                <Button type="submit" disabled={!changed || saving}>{saving ? "Saving…" : "Save Changes"}</Button>
              </div>
            </section>

            <aside className="rounded-md border border-outline-variant bg-surface-container-lowest p-5 lg:col-span-4">
              <h2 className="mb-4 font-title text-title-md">Account Information</h2>
              <dl className="flex flex-col gap-3 font-body text-body-sm">
                <div><dt className="text-on-surface-variant">Account Role</dt><dd className="font-bold">{roleLabel}</dd></div>
                <div><dt className="text-on-surface-variant">Email Address</dt><dd className="break-all font-bold">{email}</dd></div>
              </dl>
              <p className="mt-5 border-t border-outline-variant pt-4 font-body text-body-sm text-on-surface-variant">Role permissions and email identity are managed securely by the platform.</p>
            </aside>
          </form>
        </main>
      </div>
    </div>
  );
}

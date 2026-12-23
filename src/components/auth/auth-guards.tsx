"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { getRoleLandingUrl, getSafeReturnUrl } from "@/lib/auth-route";
import type { UserRole } from "@/lib/auth-validation";
import { useAuthSession } from "@/providers/auth-provider";

export function AuthLoadingView() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-outline border-t-primary" />
      <span className="sr-only">Checking authentication...</span>
    </div>
  );
}

export function AuthenticatedGuard({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: readonly UserRole[];
}) {
  const router = useRouter();
  const session = useAuthSession();

  useEffect(() => {
    if (session.isPending) return;
    if (!session.data) {
      const next = getSafeReturnUrl(`${window.location.pathname}${window.location.search}`);
      router.replace(next ? `/login?returnTo=${encodeURIComponent(next)}` : "/login");
      return;
    }
    const role = session.data.user.role as UserRole | undefined;
    if (allowedRoles && (!role || !allowedRoles.includes(role))) {
      router.replace(getRoleLandingUrl(role));
    }
  }, [allowedRoles, router, session.data, session.isPending]);

  if (session.isPending) return <AuthLoadingView />;
  if (!session.data) return <AuthLoadingView />;
  const role = session.data.user.role as UserRole | undefined;
  if (allowedRoles && (!role || !allowedRoles.includes(role))) return <AuthLoadingView />;
  return <>{children}</>;
}

export function PublicOnlyGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const session = useAuthSession();

  useEffect(() => {
    if (session.isPending || !session.data) return;
    const params = new URLSearchParams(window.location.search);
    const returnTo = getSafeReturnUrl(params.get("returnTo"));
    router.replace(returnTo ?? getRoleLandingUrl(session.data.user.role));
  }, [router, session.data, session.isPending]);

  if (session.isPending) return <AuthLoadingView />;
  if (session.data) return <AuthLoadingView />;
  return <>{children}</>;
}

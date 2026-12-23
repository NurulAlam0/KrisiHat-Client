"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AuthenticatedGuard, AuthLoadingView } from "@/components/auth/auth-guards";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { useAuthSession } from "@/providers/auth-provider";

interface DashboardNavigationItem {
  readonly label: string;
  readonly icon: IconName;
  readonly href?: string;
  readonly disabled?: boolean;
}

const DASHBOARD_NAVIGATION: readonly DashboardNavigationItem[] = [
  { label: "Overview", icon: "dashboard", href: "/dashboard/user" },
  { label: "My Orders", icon: "shopping_bag", href: "/dashboard/user/orders" },
  { label: "Payment History", icon: "receipt_long", href: "/dashboard/user/payments" },
  { label: "Browse Harvests", icon: "eco", href: "/batches" },
  { label: "My Profile", icon: "person", href: "/dashboard/profile" },
];

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "KH";
}

function isActiveItem(item: DashboardNavigationItem, pathname: string): boolean {
  if (!item.href) return false;
  if (item.href === "/dashboard/user") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavigationLink({
  item,
  pathname,
  onNavigate,
}: {
  item: DashboardNavigationItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = isActiveItem(item, pathname);
  const className = cn(
    "flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg transition-colors duration-state-change",
    active
      ? "bg-primary-container text-on-primary-container"
      : item.disabled
        ? "cursor-not-allowed text-on-surface-variant/60"
        : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
  );
  const content = (
    <>
      <Icon name={item.icon} className="h-5 w-5" />
      <span>{item.label}</span>
      {item.disabled ? (
        <span className="ml-auto font-body text-label-sm text-on-surface-variant">
          Not available
        </span>
      ) : null}
    </>
  );

  if (item.href === undefined || item.disabled) {
    return (
      <span aria-disabled="true" className={className} title={`${item.label} is not available yet`}>
        {content}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn("relative", className)}
    >
      {active ? (
        <span
          aria-hidden="true"
          className="absolute bottom-2 left-0 top-2 w-1 rounded-r bg-primary"
        />
      ) : null}
      {content}
    </Link>
  );
}

function BuyerAccessDenied() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center gap-4 px-page-margin text-center"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
        <Icon name="info" className="h-7 w-7" />
      </span>
      <h1 className="font-headline text-headline-md text-on-surface">
        Buyer account required
      </h1>
      <p className="max-w-md font-body text-body-sm text-on-surface-variant">
        This dashboard is available only to buyer accounts. Your account is still signed in.
      </p>
      <ButtonLink href="/batches">Browse Harvests</ButtonLink>
    </main>
  );
}

export function BuyerDashboardGuard({ children }: { children: ReactNode }) {
  const session = useAuthSession();
  if (session.isPending) return <AuthLoadingView />;
  if (session.data && session.data.user.role !== "user") {
    return <BuyerAccessDenied />;
  }
  return <AuthenticatedGuard allowedRoles={["user"]}>{children}</AuthenticatedGuard>;
}

function DashboardSidebar({
  pathname,
  name,
  onSignOut,
  signingOut,
  signOutError,
}: {
  pathname: string;
  name: string;
  onSignOut: () => void;
  signingOut: boolean;
  signOutError: string | null;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-outline-variant bg-surface-container-lowest lg:flex">
      <div className="flex h-20 items-center border-b border-outline-variant px-6">
        <Link href="/" aria-label="KrishiHaat home" className="flex items-center gap-3">
          <BrandLogo className="h-10" />
        </Link>
      </div>
      <nav
        aria-label="Buyer Dashboard Navigation"
        className="flex flex-1 flex-col gap-1.5 px-4 py-6"
      >
        {DASHBOARD_NAVIGATION.map((item) => (
          <NavigationLink key={item.label} item={item} pathname={pathname} />
        ))}
      </nav>
      <div className="flex flex-col gap-4 border-t border-outline-variant px-4 py-5">
        <div className="flex items-center gap-3 rounded border border-outline-variant bg-surface-container-low px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-label text-label-md text-on-primary">
            {initials(name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-title text-title-md text-on-surface">{name}</p>
            <p className="font-label text-label-sm text-primary">Buyer</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          className="flex items-center gap-3 rounded px-3.5 py-2 text-left font-label text-label-md text-on-surface-variant hover:bg-surface-container-low hover:text-error disabled:opacity-60"
        >
          <Icon name="logout" className="h-5 w-5" />
          <span>{signingOut ? "Signing out…" : "Logout"}</span>
        </button>
        {signOutError ? (
          <p role="alert" className="px-3 font-body text-body-sm text-error">
            {signOutError}
          </p>
        ) : null}
      </div>
    </aside>
  );
}

export function BuyerDashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/dashboard/user";
  const router = useRouter();
  const session = useAuthSession();
  const name = session.data?.user.name ?? "Buyer";
  const firstName = name.trim().split(/\s+/)[0] || "Buyer";
  const isOrdersPage = pathname.startsWith("/dashboard/user/orders");
  const isPaymentsPage = pathname.startsWith("/dashboard/user/payments");
  const title = isOrdersPage ? "My Orders" : isPaymentsPage ? "Payment History" : "Overview";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setSignOutError("We couldn't sign you out. Please try again.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setSignOutError("We couldn't sign you out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-surface">
      <DashboardSidebar
        pathname={pathname}
        name={name}
        onSignOut={() => void signOut()}
        signingOut={signingOut}
        signOutError={signOutError}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest">
          <div className="mx-auto flex min-h-16 max-w-[1160px] items-center justify-between gap-3 px-page-margin py-3 lg:min-h-20 lg:px-10 lg:py-0">
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close dashboard menu" : "Open dashboard menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="buyer-mobile-navigation"
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant"
              >
                <Icon name={mobileMenuOpen ? "close" : "menu"} className="h-[22px] w-[22px]" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-headline text-headline-sm text-on-surface">
                  {title}
                </h1>
                {!isOrdersPage ? (
                  <p className="truncate font-body text-body-sm text-on-surface-variant">
                    Welcome back, {firstName}
                  </p>
                ) : null}
              </div>
            </div>

            {isOrdersPage || isPaymentsPage ? (
              <div className="hidden min-w-0 flex-1 flex-col gap-0.5 lg:flex">
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant"
                >
                  <Link href="/dashboard/user" className="hover:text-primary">
                    Dashboard
                  </Link>
                  <span aria-hidden="true">/</span>
                  <span aria-current="page" className="font-bold text-on-surface">
                    {isPaymentsPage ? "Payment History" : "My Orders"}
                  </span>
                </nav>
                <h1 className="font-headline text-headline-md text-on-surface">
                  {isPaymentsPage ? "Payment History" : "My Orders"}
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {isPaymentsPage
                    ? "View your harvest payment attempts and status."
                    : "View and track all your harvest pre-orders."}
                </p>
              </div>
            ) : (
              <div className="hidden min-w-0 flex-1 lg:block">
                <div className="flex items-center gap-3">
                  <h1 className="font-headline text-headline-md text-on-surface">
                    Overview
                  </h1>
                  <span aria-hidden="true" className="text-outline-variant">
                    |
                  </span>
                  <span className="font-body text-body-md text-on-surface">
                    Welcome back, {firstName}!
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Here&apos;s what&apos;s happening with your harvest orders.
                </p>
              </div>
            )}

            {isOrdersPage ? (
              <ButtonLink
                href="/batches"
                size="sm"
                className="shrink-0 lg:px-5 lg:py-2.5 lg:text-label-lg"
              >
                <span className="hidden sm:inline">Explore Harvests</span>
                <span className="sm:hidden">Explore</span>
                <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
              </ButtonLink>
            ) : (
              <>
                <div className="hidden shrink-0 items-center gap-3 lg:flex">
                  <button
                    type="button"
                    disabled
                    aria-label="Notifications are not available yet"
                    title="Notifications are not available yet"
                    className="relative flex h-10 w-10 items-center justify-center rounded border border-outline-variant text-on-surface-variant disabled:cursor-not-allowed"
                  >
                    <Icon name="notifications" className="h-5 w-5" />
                  </button>
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Account menu"
                      aria-expanded={accountMenuOpen}
                      onClick={() => setAccountMenuOpen((open) => !open)}
                      className="flex h-10 items-center gap-2 rounded border border-outline-variant bg-surface-container-lowest py-1 pl-1.5 pr-3 hover:bg-surface-container-low"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary font-label text-label-sm text-on-primary">
                        {initials(name)}
                      </span>
                      <span className="max-w-32 truncate font-label text-label-md text-on-surface">
                        {firstName}
                      </span>
                      <Icon name="expand_more" className="h-[18px] w-[18px] text-on-surface-variant" />
                    </button>
                    {accountMenuOpen ? (
                      <div className="absolute right-0 top-full z-40 mt-2 min-w-44 rounded border border-outline-variant bg-surface-container-lowest p-2 shadow-hover">
                        <button
                          type="button"
                          onClick={() => void signOut()}
                          disabled={signingOut}
                          className="flex w-full items-center gap-2 rounded px-3 py-2 text-left font-label text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60"
                        >
                          <Icon name="logout" className="h-4 w-4" />
                          {signingOut ? "Signing out…" : "Logout"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 lg:hidden">
                  <button
                    type="button"
                    disabled
                    aria-label="Notifications are not available yet"
                    title="Notifications are not available yet"
                    className="relative flex h-10 w-10 items-center justify-center rounded border border-outline-variant text-on-surface-variant disabled:cursor-not-allowed"
                  >
                    <Icon name="notifications" className="h-5 w-5" />
                  </button>
                  <span
                    aria-label={name}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-label text-label-sm text-on-primary"
                  >
                    {initials(name)}
                  </span>
                </div>
              </>
            )}
          </div>
          <nav
            id="buyer-mobile-navigation"
            aria-label="Buyer Mobile Navigation"
            hidden={!mobileMenuOpen}
            className="flex flex-col gap-1.5 border-t border-outline-variant bg-surface-container-lowest px-page-margin py-4 lg:hidden"
          >
            {DASHBOARD_NAVIGATION.map((item) => (
              <NavigationLink
                key={item.label}
                item={item}
                pathname={pathname}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            ))}
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="flex items-center gap-3 border-t border-outline-variant px-3 py-3 text-left font-label text-label-md text-error disabled:opacity-60"
            >
              <Icon name="logout" className="h-5 w-5" />
              <span>{signingOut ? "Signing out…" : "Logout"}</span>
            </button>
            {signOutError ? (
              <p role="alert" className="px-3 font-body text-body-sm text-error">
                {signOutError}
              </p>
            ) : null}
          </nav>
        </header>
        <main id="main-content" className="flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}

export function BuyerDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <BuyerDashboardGuard>
      <BuyerDashboardShell>{children}</BuyerDashboardShell>
    </BuyerDashboardGuard>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AuthenticatedGuard, AuthLoadingView } from "@/components/auth/auth-guards";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Icon, type IconName } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { useAuthSession } from "@/providers/auth-provider";
import { useTranslation } from "@/i18n/use-translation";

const items: readonly { label: string; icon: IconName; href: string }[] = [
  { label: "Overview", icon: "dashboard", href: "/dashboard/admin" },
  { label: "Manage Crops", icon: "eco", href: "/dashboard/admin/crops" },
  { label: "Manage Users", icon: "group", href: "/dashboard/admin/users" },
  { label: "All Batches", icon: "inventory_2", href: "/dashboard/admin/batches" },
  { label: "Transactions", icon: "receipt_long", href: "/dashboard/admin/transactions" },
];

export function AdminDashboardGuard({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const session = useAuthSession();
  if (session.isPending) return <AuthLoadingView />;
  if (session.data && session.data.user.role !== "admin") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-page-margin text-center">
        <Icon name="info" className="h-7 w-7" />
        <h1 className="font-headline text-headline-md">{t("admin.accountRequired")}</h1>
      </main>
    );
  }
  return <AuthenticatedGuard allowedRoles={["admin"]}>{children}</AuthenticatedGuard>;
}

export function AdminDashboardShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname() ?? "/dashboard/admin";
  const router = useRouter();
  const session = useAuthSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const name = session.data?.user.name ?? "Admin";
  const email = session.data?.user.email ?? "";
  const title = pathname.includes("/crops") ? t("admin.manageCrops")
      : pathname.includes("/users") ? t("admin.manageUsers")
      : pathname.includes("/batches") ? t("admin.allBatches")
      : pathname.includes("/transactions") ? t("admin.transactions")
      : t("admin.title");
  const navItems = [
    { ...items[0], label: t("operator.overview") },
    { ...items[1], label: t("admin.manageCrops") },
    { ...items[2], label: t("admin.manageUsers") },
    { ...items[3], label: t("admin.allBatches") },
    { ...items[4], label: t("admin.transactions") },
  ];

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [menuOpen]);

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    await authClient.signOut();
    router.replace("/");
  };

  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "AD";
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-outline-variant bg-surface-container-lowest lg:flex">
        <div className="flex h-20 items-center border-b border-outline-variant px-6">
          <Link href="/" className="flex items-center gap-3">
            <BrandLogo className="h-10" />
          </Link>
        </div>
        <nav aria-label={t("admin.dashboardNavigation")} className="flex flex-1 flex-col gap-1.5 px-4 py-6">
          {navItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard/admin" && pathname.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                className={cn("relative flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg",
                  active ? "bg-primary-container text-on-primary-container" : "text-on-surface-variant hover:bg-surface-container-low")}>
                {active ? <span className="absolute bottom-2 left-0 top-2 w-1 rounded-r bg-primary" /> : null}
                <Icon name={item.icon} className="h-5 w-5" /> {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex flex-col gap-4 border-t border-outline-variant px-4 py-5">
          <Link href="/" className="flex items-center gap-3 rounded px-3.5 py-2 font-label text-label-md text-on-surface-variant hover:bg-surface-container-low">
            <Icon name="arrow_back" className="h-5 w-5" /> {t("common.backToSite")}
          </Link>
          <div className="flex items-center gap-3 rounded border border-outline-variant bg-surface-container-low px-3 py-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-label text-label-md text-on-primary">{initials}</span>
            <div className="min-w-0"><p className="truncate font-title text-title-md">{name}</p><p className="flex items-center gap-1 font-label text-label-sm text-primary"><Icon name="admin_panel_settings" className="h-[14px] w-[14px]" /> {t("admin.admin")}</p></div>
          </div>
          <button type="button" onClick={() => void signOut()} disabled={signingOut} className="flex items-center gap-3 rounded px-3.5 py-2 text-left font-label text-label-md text-on-surface-variant hover:text-error">
            <Icon name="logout" className="h-5 w-5" /> {signingOut ? t("common.signingOut") : t("common.logout")}
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest">
          <div className="mx-auto flex min-h-16 max-w-[1160px] items-center justify-between gap-3 px-page-margin py-3 lg:min-h-20 lg:px-10 lg:py-4">
            <div className="flex items-center gap-2.5 lg:hidden">
              <button type="button" aria-label={t("admin.openDashboardMenu")} onClick={() => setMenuOpen((open) => !open)} className="flex h-10 w-10 items-center justify-center rounded border border-outline-variant">
                <Icon name={menuOpen ? "close" : "menu"} className="h-[22px] w-[22px]" />
              </button>
              <h1 className="font-headline text-headline-sm">{title}</h1>
            </div>
            <div className="hidden lg:block">
              <nav aria-label={t("common.breadcrumb")} className="font-body text-body-sm text-on-surface-variant">{t("admin.admin")} / <span className="font-bold text-on-surface">{title}</span></nav>
              <h1 className="mt-1 font-headline text-headline-md">{title}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate font-title text-title-md">{name}</p>
                {email ? <p className="truncate font-label text-label-sm text-on-surface-variant">{email}</p> : null}
              </div>
              <Badge variant="primary" className="hidden sm:inline-flex">{t("admin.admin")}</Badge>
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container font-label text-label-md text-on-primary-container">{initials}</span>
            </div>
          </div>
        </header>
        {menuOpen ? (
          <nav className="fixed inset-x-0 top-16 z-40 flex flex-col gap-1 border-b border-outline-variant bg-surface-container-lowest p-4 lg:hidden">
            {navItems.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded px-3.5 py-2.5 font-label text-label-lg text-on-surface-variant"><Icon name={item.icon} className="h-5 w-5" /> {item.label}</Link>)}
          </nav>
        ) : null}
        {children}
      </div>
    </div>
  );
}

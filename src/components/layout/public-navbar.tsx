"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { authClient } from "@/lib/auth-client";
import { useAuthSession } from "@/providers/auth-provider";
import { useTranslation } from "@/i18n/use-translation";
import { LanguageToggle } from "@/components/layout/language-toggle";
import type { TranslationKey } from "@/i18n/translations/en";

interface NavItem {
  key: TranslationKey;
  href: string;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { key: "nav.home", href: "/", isActive: (pathname) => pathname === "/" },
  {
    key: "nav.harvestBatches",
    href: "/batches",
    isActive: (pathname) => pathname === "/batches" || pathname.startsWith("/batches/"),
  },
  {
    key: "nav.about",
    href: "/about",
    isActive: (pathname) => pathname === "/about",
  },
  {
    key: "nav.aiAssistant",
    href: "/ai-assistant",
    isActive: (pathname) =>
      pathname === "/ai-assistant" || pathname.startsWith("/ai-assistant/"),
  },
];

interface PublicNavbarProps {
  mobileVariant?: "default" | "loginOnly";
}

export function PublicNavbar({ mobileVariant = "default" }: PublicNavbarProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const session = useAuthSession();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const isLoginOnly = mobileVariant === "loginOnly";

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstLink = drawerRef.current?.querySelector<HTMLElement>("a");
    firstLink?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };

    const desktopQuery = window.matchMedia("(min-width: 768px)");
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    desktopQuery.addEventListener("change", handleViewportChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      desktopQuery.removeEventListener("change", handleViewportChange);
    };
  }, [open]);

  useEffect(() => {
    if (!profileMenuOpen) return;

    const isInsideProfileUi = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return (
        target.closest('[role="menu"]') !== null ||
        target.closest('button[aria-haspopup="menu"]') !== null
      );
    };
    const focusProfileToggle = () => {
      const toggles = document.querySelectorAll<HTMLButtonElement>(
        'button[aria-haspopup="menu"]',
      );
      for (const toggle of toggles) {
        if (toggle.offsetParent !== null) {
          toggle.focus();
          return;
        }
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!isInsideProfileUi(event.target)) setProfileMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        focusProfileToggle();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileMenuOpen]);

  const closeDrawer = () => setOpen(false);
  const signOut = async () => {
    await authClient.signOut();
    router.replace("/");
    router.refresh();
  };
  const desktopLinkBase =
    "relative inline-flex h-full items-center font-label text-label-lg transition-colors duration-state-change";
  const role = session.data?.user.role;
  const dashboardHref =
    role === "operator"
      ? "/dashboard/operator"
      : role === "admin"
        ? "/dashboard/admin"
        : "/dashboard/user";
  const profileName = session.data?.user.name?.trim() || t("common.defaultUser");
  const profileEmail = session.data?.user.email || "";
  const profileInitials =
    profileName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "KH";

  return (
    <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface-container-lowest">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-page-margin md:h-20 md:gap-4 md:px-8 lg:gap-8">
        {isLoginOnly ? (
          <Link
            href="/"
            aria-label={t("nav.homeAria")}
            className="flex shrink-0 items-center gap-2 rounded-sm md:hidden"
          >
            <BrandLogo className="h-9" />
          </Link>
        ) : null}

        <Link
          href="/"
          aria-label={t("nav.homeAria")}
          className={cn(
            "shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:gap-3",
            isLoginOnly ? "hidden md:flex" : "flex",
          )}
        >
          <BrandLogo className="h-10 md:h-12" />
        </Link>

        <nav aria-label={t("nav.primaryNavigation")} className="hidden h-full items-center gap-5 md:flex lg:gap-8">
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  desktopLinkBase,
                  active
                    ? "text-primary"
                    : "text-on-surface-variant hover:text-primary hover:underline hover:decoration-secondary hover:underline-offset-8",
                )}
              >
                <span>{t(item.key)}</span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-1 rounded-t-sm bg-primary"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 md:gap-2 lg:gap-4">
          <div className="hidden items-center gap-2 md:flex lg:gap-4">
            <LanguageToggle className="hidden md:inline-flex" />
            {session.data ? (
              <div className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label={t("nav.openProfileMenu")}
                  onClick={() => setProfileMenuOpen((current) => !current)}
                  className="flex h-11 items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest pl-1.5 pr-2.5 text-on-surface transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-label text-label-md text-on-primary">
                    {profileInitials}
                  </span>
                  <Icon
                    name="expand_more"
                    className={cn(
                      "h-[18px] w-[18px] text-on-surface-variant transition-transform",
                      profileMenuOpen && "rotate-180",
                    )}
                  />
                </button>
                {profileMenuOpen ? (
                  <div
                    role="menu"
                    aria-label={t("nav.profileMenu")}
                    className="absolute right-0 top-[calc(100%+10px)] w-64 overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest shadow-hover"
                  >
                    <div className="border-b border-outline-variant px-4 py-3.5">
                      <p className="truncate font-title text-title-md text-on-surface">
                        {profileName}
                      </p>
                      <p className="mt-0.5 truncate font-body text-body-sm text-on-surface-variant">
                        {profileEmail}
                      </p>
                      <span className="mt-2 inline-flex rounded-full bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-on-primary-container">
                        {role === "operator" ? t("auth.operator") : role === "admin" ? t("auth.admin") : t("auth.user")}
                      </span>
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          router.push(dashboardHref);
                        }}
                        className="flex items-center gap-3 rounded px-3 py-2.5 font-label text-label-md text-on-surface hover:bg-surface-container-low"
                      >
                        <Icon name="dashboard" className="h-[18px] w-[18px]" />
                        {t("dashboard.buyer.title")}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          router.push("/dashboard/profile");
                        }}
                        className="flex items-center gap-3 rounded px-3 py-2.5 font-label text-label-md text-on-surface hover:bg-surface-container-low"
                      >
                        <Icon name="person" className="h-[18px] w-[18px]" />
                        {t("auth.profile")}
                      </button>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        void signOut();
                      }}
                      className="flex w-full items-center gap-3 border-t border-outline-variant px-4 py-3 text-left font-label text-label-md text-error hover:bg-error/5"
                    >
                      <Icon name="logout" className="h-[18px] w-[18px]" />
                      {t("auth.logout")}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <Link href="/login" className="inline-flex items-center rounded px-3 py-2.5 font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low hover:text-primary lg:px-4">
                  {t("auth.login")}
                </Link>
                <ButtonLink href="/register" size="nav">
                  {t("auth.register")}
                </ButtonLink>
              </>
            )}
          </div>

          {isLoginOnly ? (
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded bg-primary px-3.5 py-1.5 font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
            >
              {t("auth.login")}
            </Link>
          ) : (
            <>
              {session.data ? (
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label={t("nav.openProfileMenu")}
                  onClick={() => {
                    setOpen(false);
                    setProfileMenuOpen((current) => !current);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-primary font-label text-label-md text-on-primary md:hidden"
                >
                  {profileInitials}
                </button>
              ) : (
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center rounded bg-primary px-3.5 py-2 font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
                >
                  {t("auth.register")}
                </Link>
              )}
              <LanguageToggle className="h-10 w-10 md:hidden" />
              <button
                ref={toggleRef}
                type="button"
                aria-expanded={open}
                aria-controls="mobile-nav-drawer"
                aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
                onClick={() => {
                  setProfileMenuOpen(false);
                  setOpen((current) => !current);
                }}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors duration-state-change hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
              >
                <Icon
                  name={open ? "close" : "menu"}
                  className="h-[22px] w-[22px]"
                />
              </button>
              </>
            )}
          </div>
      </div>

      {session.data && profileMenuOpen ? (
        <div
          role="menu"
          aria-label={t("nav.profileMenu")}
          className="absolute right-4 top-14 z-50 w-64 overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest shadow-hover md:hidden"
        >
          <div className="border-b border-outline-variant px-4 py-3.5">
            <p className="truncate font-title text-title-md text-on-surface">
              {profileName}
            </p>
            <p className="mt-0.5 truncate font-body text-body-sm text-on-surface-variant">
              {profileEmail}
            </p>
            <span className="mt-2 inline-flex rounded-full bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-on-primary-container">
              {role === "operator" ? t("auth.operator") : role === "admin" ? t("auth.admin") : t("auth.user")}
            </span>
          </div>
          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenuOpen(false);
                router.push(dashboardHref);
              }}
              className="flex items-center gap-3 rounded px-3 py-2.5 font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              <Icon name="dashboard" className="h-[18px] w-[18px]" />
              {t("dashboard.buyer.title")}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenuOpen(false);
                router.push("/dashboard/profile");
              }}
              className="flex items-center gap-3 rounded px-3 py-2.5 font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              <Icon name="person" className="h-[18px] w-[18px]" />
              {t("auth.profile")}
            </button>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setProfileMenuOpen(false);
              void signOut();
            }}
            className="flex w-full items-center gap-3 border-t border-outline-variant px-4 py-3 text-left font-label text-label-md text-error hover:bg-error/5"
          >
            <Icon name="logout" className="h-[18px] w-[18px]" />
            {t("auth.logout")}
          </button>
        </div>
      ) : null}

      {isLoginOnly ? null : (
        <nav
          ref={drawerRef}
          id="mobile-nav-drawer"
          aria-label={t("nav.mobileNavigation")}
          className={cn(
            "flex-col gap-2 border-t border-outline-variant bg-surface-container-lowest px-page-margin py-4 md:hidden",
            open ? "flex" : "hidden",
          )}
        >
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeDrawer}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between rounded px-3 py-2.5 font-label text-label-lg transition-colors duration-state-change",
                  active
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface hover:bg-surface-container-low",
                )}
              >
                <span>{t(item.key)}</span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-primary"
                  />
                ) : null}
              </Link>
            );
          })}
          <LanguageToggle className="mx-auto" />
          <div className="mt-1 grid grid-cols-2 gap-3 border-t border-outline-variant pt-3">
            {session.data ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    router.push(dashboardHref);
                  }}
                  className="rounded border border-outline-variant py-2.5 text-center font-label text-label-md text-on-surface"
                >
                  {t("dashboard.buyer.title")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    router.push("/dashboard/profile");
                  }}
                  className="rounded border border-outline-variant py-2.5 text-center font-label text-label-md text-on-surface"
                >
                  {t("auth.profile")}
                </button>
                <button type="button" onClick={() => void signOut()} className="col-span-2 rounded border border-primary py-2.5 text-center font-label text-label-md text-primary">
                  {t("auth.logout")}
                </button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={closeDrawer} className="rounded border border-primary py-2.5 text-center font-label text-label-md text-primary transition-colors duration-state-change hover:bg-primary-container">
                  {t("auth.login")}
                </Link>
                <Link href="/register" onClick={closeDrawer} className="rounded bg-primary py-2.5 text-center font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-secondary">
                  {t("auth.register")}
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { GoBackButton } from "@/components/shared/go-back-button";
import {
  NotFoundIllustrationDesktop,
  NotFoundIllustrationMobile,
} from "@/components/shared/not-found-illustrations";
import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Page Not Found",
};

const HELPFUL_LINKS: readonly {
  readonly label: string;
  readonly href: string;
  readonly icon: IconName;
}[] = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Browse Harvests", href: "/batches", icon: "eco" },
  { label: "About KrishiHaat", href: "/about", icon: "info" },
  { label: "Login / Register", href: "/login", icon: "person" },
];

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* The 404 export keeps a compact logo + Login header on mobile. */}
      <PublicNavbar mobileVariant="loginOnly" />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col items-center gap-5 px-page-margin py-6 text-center md:gap-8 md:px-8 md:py-16"
      >
        <div className="flex w-full items-center justify-center rounded-md border border-outline-variant bg-surface-container-lowest p-3 md:max-w-[440px] md:p-6">
          <NotFoundIllustrationDesktop />
          <NotFoundIllustrationMobile />
        </div>

        <div className="flex max-w-xl flex-col items-center gap-2 md:gap-3">
          <span className="rounded-full bg-tertiary-container px-2.5 py-0.5 font-mono text-label-sm text-on-tertiary-container md:px-3 md:py-1 md:text-label-md md:tracking-wider">
            ERROR 404
          </span>
          <h1 className="text-balance font-headline text-headline-md text-on-surface md:font-display md:text-display-lg-mobile lg:text-display-lg">
            Oops! This Harvest Path Doesn&apos;t Exist.
          </h1>
          <p className="text-pretty font-body text-body-sm text-on-surface-variant md:text-body-lg">
            The page you&apos;re looking for may have moved, been removed, or
            is no longer available.
          </p>
        </div>

        <div className="flex w-full flex-col items-center gap-2.5 md:w-auto md:gap-3">
          <div className="flex w-full flex-col gap-2.5 md:w-auto md:flex-row md:flex-wrap md:items-center md:justify-center md:gap-3.5">
            <ButtonLink href="/" size="cta" className="w-full md:w-auto">
              Back to Home
            </ButtonLink>
            <ButtonLink
              href="/batches"
              variant="neutral"
              size="cta"
              className="w-full md:w-auto"
            >
              Explore Harvests
            </ButtonLink>
          </div>
          <GoBackButton />
        </div>

        <section
          aria-label="Helpful Navigation Links"
          className="flex w-full max-w-[760px] flex-col items-center gap-2.5 border-t border-outline-variant pt-4 md:gap-4"
        >
          <h2 className="font-title text-title-md text-on-surface-variant">
            Looking for something else?
          </h2>
          <div className="grid w-full grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
            {HELPFUL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center justify-center gap-2 rounded border border-outline-variant bg-surface-container-lowest p-2.5 text-center font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary md:rounded-md md:p-3.5"
              >
                <span className="hidden md:inline-flex">
                  <Icon
                    name={link.icon}
                    className="h-[18px] w-[18px] text-primary"
                  />
                </span>
                <span>{link.label}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter compactMobile />
    </div>
  );
}

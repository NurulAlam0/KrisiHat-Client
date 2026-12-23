import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Icon } from "@/components/ui/icons";

interface FooterLink {
  label: string;
  href: string;
}

const QUICK_LINKS: readonly FooterLink[] = [
  { label: "Home", href: "/" },
  { label: "Harvest Batches", href: "/batches" },
  { label: "About", href: "/about" },
  { label: "AI Assistant", href: "/ai-assistant" },
];

const HARVEST_CATEGORIES: readonly FooterLink[] = [
  { label: "Seasonal Fruits", href: "/batches" },
  { label: "Fresh Vegetables", href: "/batches" },
  { label: "Spices & Chilies", href: "/batches" },
  { label: "Root Crops", href: "/batches" },
];

/*
 * The export's fourth footer column contained placeholder contact details and
 * social icons had hash-only destinations. Those are intentionally replaced
 * with real account/discovery routes until verified contact and social URLs exist.
 */
const GET_STARTED_LINKS: readonly FooterLink[] = [
  { label: "Explore Harvests", href: "/batches" },
  { label: "Create Account", href: "/register" },
  { label: "Sign In", href: "/login" },
  { label: "Join as a Farm Partner", href: "/register" },
];

const BRAND_DESCRIPTION =
  "Bangladesh's farm-to-home harvest pre-order marketplace connecting verified grower collectives with everyday households.";

function FooterColumns() {
  return (
    <>
      <div className="flex flex-col gap-3 md:col-span-2">
        <h3 className="font-title text-title-md text-on-surface">Quick Links</h3>
        <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-variant">
          {QUICK_LINKS.map((link) => (
            <li key={link.label}>
              <Link
                href={link.href}
                className="transition-colors duration-state-change hover:text-primary"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3 md:col-span-3">
        <h3 className="font-title text-title-md text-on-surface">Harvest Categories</h3>
        <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-variant">
          {HARVEST_CATEGORIES.map((link) => (
            <li key={link.label}>
              <Link
                href={link.href}
                className="transition-colors duration-state-change hover:text-primary"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3 md:col-span-3">
        <h3 className="font-title text-title-md text-on-surface">Get Started</h3>
        <ul className="flex flex-col gap-2 font-body text-body-sm text-on-surface-variant">
          {GET_STARTED_LINKS.map((link) => (
            <li key={link.label}>
              <Link
                href={link.href}
                className="transition-colors duration-state-change hover:text-primary"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function MobileFooterGroup({ title, links }: { title: string; links: readonly FooterLink[] }) {
  return (
    <details className="group py-3.5">
      <summary className="flex cursor-pointer list-none items-center justify-between font-title text-title-md text-on-surface">
        <span>{title}</span>
        <Icon
          name="expand_more"
          className="h-5 w-5 text-on-surface-variant transition-transform duration-state-change group-open:rotate-180"
        />
      </summary>
      <ul className="flex flex-col gap-2 pt-3 font-body text-body-sm text-on-surface-variant">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="transition-colors duration-state-change hover:text-primary"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Shared public footer. `compactMobile` reproduces the shorter mobile footer
 * used by the 404 export while keeping the full desktop footer unchanged.
 */
export function SiteFooter({ compactMobile = false }: { compactMobile?: boolean }) {
  return (
    <footer className="border-t border-outline-variant bg-surface-container-lowest">
      {/* Desktop / tablet footer */}
      <div className="mx-auto hidden max-w-[1280px] px-4 py-14 sm:px-8 md:block">
        <div className="grid grid-cols-1 gap-10 border-b border-outline-variant pb-12 md:grid-cols-12">
          <div className="flex flex-col gap-4 md:col-span-4">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-12" />
            </div>
            <p className="max-w-xs font-body text-body-sm text-on-surface-variant">
              {BRAND_DESCRIPTION}
            </p>
          </div>
          <FooterColumns />
        </div>
        <div className="flex flex-col items-center justify-between gap-4 pt-8 sm:flex-row">
          <p className="font-body text-body-sm text-on-surface-variant">
            © 2026 KrishiHaat. All rights reserved.
          </p>
        </div>
      </div>

      {/* Mobile footer */}
      {compactMobile ? (
        <div className="flex flex-col gap-2 px-page-margin py-6 text-center font-body text-body-sm text-on-surface-variant md:hidden">
          <p>© 2026 KrishiHaat. All rights reserved.</p>
          <div className="flex justify-center gap-4">
            <Link href="/" className="transition-colors duration-state-change hover:text-primary">
              Home
            </Link>
            <Link href="/batches" className="transition-colors duration-state-change hover:text-primary">
              Harvests
            </Link>
            <Link href="/about" className="transition-colors duration-state-change hover:text-primary">
              About
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6 px-page-margin py-10 md:hidden">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="h-12" />
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              {BRAND_DESCRIPTION}
            </p>
          </div>

          <div className="flex flex-col divide-y divide-outline-variant border-y border-outline-variant">
            <MobileFooterGroup title="Quick Links" links={QUICK_LINKS} />
            <MobileFooterGroup title="Harvest Categories" links={HARVEST_CATEGORIES} />
            <MobileFooterGroup title="Get Started" links={GET_STARTED_LINKS} />
          </div>

          <div className="flex items-center justify-between gap-4">
            <p className="font-body text-body-sm text-on-surface-variant">© 2026 KrishiHaat.</p>
          </div>
        </div>
      )}
    </footer>
  );
}

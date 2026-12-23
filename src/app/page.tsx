"use client";

import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";
import { ResponsiveImage } from "@/components/ui/responsive-image";
import { HeroHarvestCard } from "@/features/batches/hero-harvest-card";
import { HarvestShowcase } from "@/features/batches/harvest-showcase";
import { HomeBatchesProvider } from "@/features/batches/home-batches-provider";
import { useTranslation } from "@/i18n/use-translation";
import type { TranslationKey } from "@/i18n/translations/en";

const TRUST_ITEMS: readonly {
  readonly icon: IconName;
  readonly titleKey: TranslationKey;
  readonly desktopCopyKey: TranslationKey;
  readonly mobileCopyKey: TranslationKey;
}[] = [
  {
    icon: "agriculture",
    titleKey: "home.directFromFarmers",
    desktopCopyKey: "home.directFromFarmersDesc",
    mobileCopyKey: "home.directFromFarmersDescMobile",
  },
  {
    icon: "verified_user",
    titleKey: "home.verifiedPartners",
    desktopCopyKey: "home.verifiedPartnersDesc",
    mobileCopyKey: "home.verifiedPartnersDescMobile",
  },
  {
    icon: "lock",
    titleKey: "home.securePayments",
    desktopCopyKey: "home.securePaymentsDesc",
    mobileCopyKey: "home.securePaymentsDescMobile",
  },
];

const PROCESS_STEPS: readonly {
  readonly icon: IconName;
  readonly stepKey: TranslationKey;
  readonly titleKey: TranslationKey;
  readonly descriptionKey: TranslationKey;
}[] = [
  {
    icon: "search",
    stepKey: "about.step01",
    titleKey: "home.howItWorksTitle",
    descriptionKey: "home.transparentSourcingDescMobile",
  },
  {
    icon: "shopping_basket",
    stepKey: "about.step02",
    titleKey: "batches.availableLabel",
    descriptionKey: "batches.availableHarvests",
  },
  {
    icon: "payments",
    stepKey: "about.step03",
    titleKey: "payment.title",
    descriptionKey: "payment.paymentSuccessful",
  },
  {
    icon: "local_shipping",
    stepKey: "about.step04",
    titleKey: "dashboard.buyer.delivered",
    descriptionKey: "dashboard.buyer.trackActivePreOrders",
  },
];

const MOBILE_PROCESS_STEPS: readonly {
  readonly icon: IconName;
  readonly stepKey: TranslationKey;
  readonly titleKey: TranslationKey;
  readonly descriptionKey: TranslationKey;
}[] = [
  {
    icon: "search",
    stepKey: "about.step01",
    titleKey: "home.howItWorksTitle",
    descriptionKey: "batches.availableHarvests",
  },
  {
    icon: "shopping_basket",
    stepKey: "about.step02",
    titleKey: "batches.availableLabel",
    descriptionKey: "batches.availableHarvests",
  },
  {
    icon: "payments",
    stepKey: "about.step03",
    titleKey: "payment.title",
    descriptionKey: "payment.paymentSuccessful",
  },
  {
    icon: "local_shipping",
    stepKey: "about.step04",
    titleKey: "dashboard.buyer.delivered",
    descriptionKey: "dashboard.buyer.trackActivePreOrders",
  },
];

function HeroSection() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto w-full max-w-[1280px] px-page-margin pb-10 pt-8 md:px-8 md:pb-16 md:pt-12 lg:pb-20 lg:pt-16">
      <div className="grid grid-cols-1 items-center gap-6 md:gap-12 lg:grid-cols-12">
        <div className="flex w-full flex-col gap-4 md:gap-6 lg:col-span-6 lg:items-start">
          <span className="font-label text-label-sm uppercase tracking-wider text-warning">
            {t("home.tagline")}
          </span>
          <h1 className="text-balance font-display text-display-lg-mobile text-on-surface md:text-display-lg">
            {t("home.heroTitle")}
          </h1>
          <p className="max-w-prose text-pretty font-body text-body-md text-on-surface-variant md:text-body-lg">
            {t("home.heroDescription")}
          </p>

          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap md:items-center md:gap-4 md:pt-2">
            <ButtonLink href="/batches" size="lg" className="w-full md:w-auto">
              <span>{t("home.exploreHarvests")}</span>
              <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
            </ButtonLink>
            <ButtonLink
              href="/ai-assistant"
              variant="outline"
              size="lg"
              className="w-full md:w-auto"
            >
              {t("home.aiAssistant")}
            </ButtonLink>
            <p className="flex items-center gap-2 pt-1 font-body text-body-sm text-on-surface-variant md:hidden">
              <Icon name="verified" className="h-[18px] w-[18px] text-secondary" />
              <span>{t("home.connectingFarmers")}</span>
            </p>
          </div>

          <p className="hidden items-center gap-2.5 pt-2 font-body text-body-sm text-on-surface-variant md:flex">
            <Icon name="verified" className="h-[18px] w-[18px] text-secondary" />
            <span>{t("home.connectingFarmers")}</span>
          </p>
        </div>

        <div className="relative lg:col-span-6">
          <div className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-low lg:rounded-lg">
            <div className="aspect-[4/3] w-full">
              <ResponsiveImage
                name="hero-produce"
                width={1200}
                height={896}
                priority
                alt="Freshly harvested Bangladeshi mangoes, red tomatoes, green chilies, and leafy vegetables in woven bamboo baskets in natural morning daylight"
              />
            </div>
          </div>
          <div className="mt-3 lg:mt-0">
            <HeroHarvestCard />
          </div>
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  const { t } = useTranslation();
  return (
    <section
      aria-label={t("home.trustAria")}
      className="border-y border-outline-variant bg-surface-container-low"
    >
      <div className="mx-auto max-w-[1280px] px-page-margin py-6 md:px-8 md:py-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-8">
          {TRUST_ITEMS.map((item) => (
            <div key={item.titleKey} className="flex items-center gap-3.5 md:gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container md:h-11 md:w-11">
                <Icon name={item.icon} className="h-5 w-5 md:h-[22px] md:w-[22px]" />
              </div>
              <div>
                <h2 className="font-title text-title-md text-on-surface">
                  {t(item.titleKey)}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  <span className="md:hidden">{t(item.mobileCopyKey)}</span>
                  <span className="hidden md:inline">{t(item.desktopCopyKey)}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DesktopProcessSteps() {
  const { t } = useTranslation();
  return (
    <div className="relative hidden md:block">
      <div
        aria-hidden="true"
        className="absolute left-6 right-6 top-6 hidden h-px bg-outline-variant md:block"
      />
      <ol className="relative grid list-none grid-cols-4 gap-8 p-0">
        {PROCESS_STEPS.map((step) => (
          <li key={step.stepKey} className="relative flex flex-col gap-3">
            <div className="z-10 flex h-12 w-12 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-primary">
              <Icon name={step.icon} className="h-[22px] w-[22px]" />
            </div>
            <span className="font-mono text-mono-sm text-tertiary">
              {t(step.stepKey)}
            </span>
            <h3 className="font-title text-title-lg text-on-surface">
              {t(step.titleKey)}
            </h3>
            <p className="text-pretty font-body text-body-sm text-on-surface-variant">
              {t(step.descriptionKey)}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function MobileProcessSteps() {
  const { t } = useTranslation();
  return (
    <div className="relative flex flex-col gap-6 pl-4 md:hidden">
      <div
        aria-hidden="true"
        className="absolute bottom-3 left-9 top-3 w-px bg-outline-variant"
      />
      <ol className="relative m-0 flex list-none flex-col gap-6 p-0">
        {MOBILE_PROCESS_STEPS.map((step) => (
          <li key={step.stepKey} className="relative flex items-start gap-4">
            <div className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-primary">
              <Icon name={step.icon} className="h-[18px] w-[18px]" />
            </div>
            <div>
              <span className="font-mono text-mono-sm text-tertiary">
                {t(step.stepKey)}
              </span>
              <h3 className="font-title text-title-md text-on-surface">
                {t(step.titleKey)}
              </h3>
              <p className="text-pretty font-body text-body-sm text-on-surface-variant">
                {t(step.descriptionKey)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function HowItWorksSection() {
  const { t } = useTranslation();
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-20 border-y border-outline-variant bg-surface-container-low"
    >
      <div className="mx-auto max-w-[1280px] px-page-margin py-12 md:px-8 md:py-16 lg:py-20">
        <div className="mb-12 flex max-w-xl flex-col gap-1 md:gap-2">
          <span className="font-label text-label-sm uppercase tracking-wider text-tertiary">
            {t("home.howItWorks")}
          </span>
          <h2
            id="how-it-works-heading"
            className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg"
          >
            {t("home.howItWorksTitle")}
          </h2>
        </div>

        <DesktopProcessSteps />
        <MobileProcessSteps />
      </div>
    </section>
  );
}

function StorySection() {
  const { t } = useTranslation();
  return (
    <section
      id="our-story"
      aria-labelledby="our-story-heading"
      className="mx-auto w-full max-w-[1280px] scroll-mt-20 px-page-margin py-12 md:px-8 md:py-16 lg:py-20"
    >
      <div className="grid grid-cols-1 items-center gap-6 md:gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-low lg:rounded-lg">
            <div className="aspect-[4/3] w-full">
              <ResponsiveImage
                name="story-farmer-field"
                width={1200}
                height={896}
                alt="Bangladeshi farmer inspecting lush green crops in a sunlit rural agricultural field"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start gap-3 md:gap-5 lg:col-span-6">
          <span className="font-label text-label-sm uppercase tracking-wider text-warning">
            {t("home.transparentSourcing")}
          </span>
          <h2
            id="our-story-heading"
            className="text-balance font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg"
          >
            {t("home.knowWhereFood")}
          </h2>
          <p className="max-w-prose text-pretty font-body text-body-md text-on-surface-variant md:text-body-lg">
            <span className="md:hidden">
              {t("home.transparentSourcingDescMobile")}
            </span>
            <span className="hidden md:inline">
              {t("home.transparentSourcingDescDesktop")}
            </span>
          </p>
          <ButtonLink
            href="/about"
            variant="outlineFill"
            size="story"
            className="mt-2 w-full md:w-auto"
          >
            <span>{t("home.discoverOurStory")}</span>
            <span className="hidden md:inline-flex">
              <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
            </span>
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

function PartnerCtaSection() {
  const { t } = useTranslation();
  return (
    <section
      id="partner-cta"
      aria-labelledby="partner-cta-heading"
      className="bg-primary text-on-primary"
    >
      <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-5 px-page-margin py-12 md:flex-row md:items-center md:gap-8 md:px-8 md:py-16 lg:py-20">
        <div className="flex max-w-xl flex-col gap-2 md:gap-3">
          <h2
            id="partner-cta-heading"
            className="font-headline text-headline-lg-mobile text-on-primary md:text-headline-lg"
          >
            {t("home.partnerCtaTitle")}
          </h2>
          <p className="font-body text-body-md text-primary-container md:text-body-lg">
            {t("home.partnerCtaDesc")}
          </p>
        </div>
        <ButtonLink
          href="/register"
          variant="inverse"
          size="lg"
          className="w-full shrink-0 md:w-auto"
        >
          <span>{t("home.joinFarmPartner")}</span>
          <span className="hidden md:inline-flex">
            <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
          </span>
        </ButtonLink>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <HomeBatchesProvider>
        <main id="main-content" className="flex-1">
          <HeroSection />
          <TrustStrip />
          <HarvestShowcase />
          <HowItWorksSection />
          <StorySection />
          <PartnerCtaSection />
        </main>
      </HomeBatchesProvider>
      <SiteFooter />
    </div>
  );
}
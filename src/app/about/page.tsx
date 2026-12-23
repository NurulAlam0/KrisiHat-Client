"use client";

import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";
import { ResponsiveImage } from "@/components/ui/responsive-image";
import { useTranslation } from "@/i18n/use-translation";
import type { TranslationKey } from "@/i18n/translations/en";

const STEPS: readonly {
  readonly icon: IconName;
  readonly stepKey: TranslationKey;
  readonly titleKey: TranslationKey;
  readonly descriptionKey: TranslationKey;
}[] = [
  {
    icon: "travel_explore",
    stepKey: "about.step01",
    titleKey: "about.stepDiscoverHarvests",
    descriptionKey: "about.stepDiscoverHarvestsDesc",
  },
  {
    icon: "inventory_2",
    stepKey: "about.step02",
    titleKey: "about.stepChooseBatch",
    descriptionKey: "about.stepChooseBatchDesc",
  },
  {
    icon: "lock",
    stepKey: "about.step03",
    titleKey: "about.stepPreOrderSecurely",
    descriptionKey: "about.stepPreOrderSecurelyDesc",
  },
  {
    icon: "local_shipping",
    stepKey: "about.step04",
    titleKey: "about.stepReceiveHarvest",
    descriptionKey: "about.stepReceiveHarvestDesc",
  },
];

const TRUST_POINTS: readonly {
  readonly icon: IconName;
  readonly titleKey: TranslationKey;
  readonly desktopCopyKey: TranslationKey;
  readonly mobileCopyKey: TranslationKey;
}[] = [
  {
    icon: "fact_check",
    titleKey: "about.transparentHarvestInfo",
    desktopCopyKey: "about.transparentHarvestInfoDesktop",
    mobileCopyKey: "about.transparentHarvestInfoMobile",
  },
  {
    icon: "verified_user",
    titleKey: "about.verifiedFarmingOperators",
    desktopCopyKey: "about.verifiedFarmingOperatorsDesktop",
    mobileCopyKey: "about.verifiedFarmingOperatorsMobile",
  },
  {
    icon: "receipt_long",
    titleKey: "about.clearOrderPaymentRecords",
    desktopCopyKey: "about.clearOrderPaymentRecordsDesktop",
    mobileCopyKey: "about.clearOrderPaymentRecordsMobile",
  },
];

function AboutHero() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto w-full max-w-[1280px] px-page-margin pt-8 md:px-8 md:pb-16 md:pt-12 lg:pb-20 lg:pt-16">
      <div className="grid grid-cols-1 items-center gap-6 md:gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col gap-6 lg:col-span-6">
          <div className="flex flex-col gap-3 md:gap-6">
            <span className="font-label text-label-sm uppercase tracking-wider text-tertiary">
              {t("about.ourStory")}
            </span>
            <h1 className="text-balance font-display text-display-lg-mobile text-on-surface md:text-display-lg">
              {t("about.betterConnection")}
            </h1>
            <p className="max-w-xl text-pretty font-body text-body-md text-on-surface-variant md:text-body-lg">
              <span className="md:hidden">
                {t("about.ourStoryDescMobile")}
              </span>
              <span className="hidden md:inline">
                {t("about.ourStoryDescDesktop")}
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-4 md:pt-2">
            <ButtonLink href="/batches" size="lg" className="w-full md:w-auto">
              <span>{t("home.exploreHarvests")}</span>
              <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
            </ButtonLink>
            <ButtonLink
              href="#how-it-works"
              variant="outlineSoft"
              size="lg"
              className="w-full md:w-auto"
            >
              {t("about.howItWorks")}
            </ButtonLink>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
            <div className="aspect-[4/3] w-full">
              <ResponsiveImage
                name="about-farmer-crops"
                width={1200}
                height={896}
                priority
                alt="A Bangladeshi farmer inspecting healthy seasonal crops in a green agricultural field"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PurposeSection() {
  const { t } = useTranslation();
  return (
    <section className="border-y border-outline-variant bg-surface-container-low">
      <div className="mx-auto max-w-[1280px] px-page-margin py-10 md:px-8 md:py-16 lg:py-20">
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <div className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
              <div className="aspect-[4/3] w-full">
                <ResponsiveImage
                  name="story-farmer-field"
                  width={1200}
                  height={896}
                  alt="Bangladeshi farmer working in a sunlit field during harvest season"
                />
              </div>
            </div>
          </div>

          <div className="order-1 flex flex-col gap-3 md:gap-5 lg:order-2 lg:col-span-6">
            <span className="font-label text-label-sm uppercase tracking-wider text-primary">
              {t("about.ourPurpose")}
            </span>
            <h2 className="text-balance font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">
              {t("about.bringingHarvestCloser")}
            </h2>
            <div className="flex max-w-xl flex-col gap-3 text-pretty font-body text-body-md text-on-surface-variant md:gap-4">
              <p>
                <span className="md:hidden">
                  Too often, seasonal produce passes through several middlemen
                  before reaching your kitchen—leaving buyers uncertain about
                  origin and farmers uncertain about demand before harvest day.
                </span>
                <span className="hidden md:inline">
                  Too often, seasonal produce passes through several layers of
                  middlemen before reaching your kitchen—leaving buyers
                  uncertain about where their food was grown and farmers
                  uncertain about demand before harvest day.
                </span>
              </p>
              <p>
                <span className="md:hidden">
                  KrishiHaat makes harvest discovery straightforward. Farming
                  operators publish upcoming harvest batches with crop details,
                  district origin, available kilograms, and expected harvest
                  dates.
                </span>
                <span className="hidden md:inline">
                  KrishiHaat was built to make harvest discovery
                  straightforward. Farming operators publish upcoming harvest
                  batches with clear crop details, district origin, available
                  kilogram quantities, and expected harvest dates so households
                  can reserve what they need with confidence.
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const { t } = useTranslation();
  return (
    <section
      id="how-it-works"
      aria-labelledby="about-how-it-works-heading"
      className="mx-auto w-full max-w-[1280px] scroll-mt-20 px-page-margin md:px-8 md:py-16 lg:py-20"
    >
      <div className="flex flex-col gap-2 md:mb-12 md:max-w-2xl md:gap-3">
        <span className="font-label text-label-sm uppercase tracking-wider text-tertiary">
          {t("about.howItWorks")}
        </span>
        <h2
          id="about-how-it-works-heading"
          className="text-balance font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg"
        >
          {t("about.fromFieldToKitchen")}
        </h2>
        <p className="hidden text-pretty font-body text-body-md text-on-surface-variant md:block">
          {t("about.transparentProcess")}
        </p>
      </div>

      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute left-12 right-12 top-11 hidden h-px bg-outline-variant lg:block"
        />
        <ol className="relative m-0 grid list-none grid-cols-1 items-stretch gap-4 p-0 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
          {STEPS.map((step) => (
            <li
              key={step.stepKey}
              className="flex h-full flex-col gap-2.5 rounded-md border border-outline-variant bg-surface-container-lowest p-5 md:gap-4 md:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-secondary-container text-on-secondary-container md:h-11 md:w-11">
                  <Icon
                    name={step.icon}
                    className="h-5 w-5 md:h-[22px] md:w-[22px]"
                  />
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {t(step.stepKey)}
                </span>
              </div>
              <h3 className="font-headline text-headline-sm text-on-surface">
                {t(step.titleKey)}
              </h3>
              <p className="text-pretty font-body text-body-sm text-on-surface-variant">
                {t(step.descriptionKey)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function TrustSection() {
  const { t } = useTranslation();
  return (
    <section className="border-y border-outline-variant bg-surface-container-low">
      <div className="mx-auto max-w-[1280px] px-page-margin py-10 md:px-8 md:py-16 lg:py-20">
        <div className="flex flex-col gap-5 md:block">
          <div className="flex flex-col gap-2 md:mb-10 md:max-w-2xl md:gap-3">
            <span className="font-label text-label-sm uppercase tracking-wider text-primary">
              {t("about.builtAroundTrust")}
            </span>
            <h2 className="text-balance font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">
              <span className="md:hidden">{t("about.clarityEveryStep")}</span>
              <span className="hidden md:inline">
                {t("about.clarityEveryStep")}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 md:gap-6">
            {TRUST_POINTS.map((point) => (
              <article
                key={point.titleKey}
                className="flex h-full flex-col gap-2.5 rounded-md border border-outline-variant bg-surface-container-lowest p-5 md:gap-4 md:p-7"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container md:h-11 md:w-11">
                  <Icon
                    name={point.icon}
                    className="h-5 w-5 md:h-[22px] md:w-[22px]"
                  />
                </span>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  {t(point.titleKey)}
                </h3>
                <p className="text-pretty font-body text-body-sm text-on-surface-variant md:text-body-md">
                  <span className="md:hidden">{t(point.mobileCopyKey)}</span>
                  <span className="hidden md:inline">{t(point.desktopCopyKey)}</span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CommunitySection() {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="community-heading"
      className="mx-auto w-full max-w-[1280px] px-page-margin md:px-8 md:py-16 lg:py-20"
    >
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
            <div className="aspect-[4/3] w-full lg:aspect-[16/9]">
              <ResponsiveImage
                name="about-community-sorting"
                width={1376}
                height={768}
                alt="Bangladeshi farmers sorting freshly harvested seasonal produce into woven bamboo baskets"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:gap-5 lg:col-span-5">
          <span className="font-label text-label-sm uppercase tracking-wider text-tertiary">
            {t("about.ourCommunity")}
          </span>
          <h2
            id="community-heading"
            className="text-balance font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg"
          >
            {t("about.rootedInLocalFarming")}
          </h2>
          <p className="text-pretty font-body text-body-md text-on-surface-variant">
            <span className="lg:hidden">
              {t("about.communityDescMobile")}
            </span>
            <span className="hidden lg:inline">
              {t("about.communityDescDesktop")}
            </span>
          </p>
          <p className="hidden text-pretty font-body text-body-md text-on-surface-variant lg:block">
            {t("about.communityDemand")}
          </p>
        </div>
      </div>
    </section>
  );
}

function FinalCtaSection() {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="about-cta-heading"
      className="mx-auto w-full max-w-[1280px] px-page-margin pb-10 md:px-8 md:pb-16 lg:pb-20"
    >
      <div className="flex flex-col gap-5 rounded-md bg-primary p-6 text-on-primary md:gap-8 md:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-14">
        <div className="flex max-w-2xl flex-col gap-2 md:gap-3">
          <h2
            id="about-cta-heading"
            className="text-balance font-headline text-headline-lg-mobile text-on-primary md:text-headline-lg"
          >
            {t("about.nextHarvest")}
          </h2>
          <p className="text-pretty font-body text-body-md text-primary-container md:text-body-lg">
            <span className="md:hidden">
              {t("about.nextHarvestDescMobile")}
            </span>
            <span className="hidden md:inline">
              {t("about.nextHarvestDescDesktop")}
            </span>
          </p>
        </div>
        <div className="shrink-0">
          <ButtonLink
            href="/batches"
            variant="inverse"
            size="lg"
            className="w-full md:w-auto"
          >
            <span>{t("about.exploreHarvestBatches")}</span>
            <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main
        id="main-content"
        className="flex flex-1 flex-col gap-10 md:gap-0"
      >
        <AboutHero />
        <PurposeSection />
        <HowItWorksSection />
        <TrustSection />
        <CommunitySection />
        <FinalCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
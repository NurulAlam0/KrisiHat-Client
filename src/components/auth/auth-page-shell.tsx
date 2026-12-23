import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/shared/brand-logo";

export function AuthPageShell({
  children,
  image,
  eyebrow,
  title,
  description,
}: {
  children: ReactNode;
  image: "login" | "register" | "recovery";
  eyebrow: string;
  title: string;
  description: string;
}) {
  const imageSrc =
    image === "login"
      ? "/images/about-community-sorting.webp"
      : image === "register"
        ? "/images/auth-register-field.png"
        : "/images/auth-farmer-field.png";

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[48%_52%]">
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-primary lg:flex">
        <Image
          src={imageSrc}
          alt={
            image === "login"
              ? "Bangladeshi farming community sorting a fresh harvest"
              : "Bangladeshi farmers working in their fields"
          }
          width={1200}
          height={1024}
          priority
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-on-surface/85 via-on-surface/25 to-on-surface/40" aria-hidden="true" />
        {image === "recovery" ? (
          <div className="relative z-10 p-10">
            <Link
              href="/"
              className="inline-flex items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-2.5"
            >
              <BrandLogo className="h-12" />
            </Link>
          </div>
        ) : null}
        <div className="relative z-10 flex max-w-lg flex-col gap-3 p-10">
          <span className="font-label text-label-sm uppercase tracking-wider text-primary-container">{eyebrow}</span>
          <h2 className="font-display text-headline-lg text-on-primary">{title}</h2>
          <p className="font-body text-body-lg text-primary-container">{description}</p>
        </div>
      </aside>
      <main id="main-content" className="flex flex-col justify-center bg-surface px-page-margin py-8 md:px-12 lg:py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-7">{children}</div>
      </main>
    </div>
  );
}

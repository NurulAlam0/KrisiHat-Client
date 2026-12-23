"use client";

import { cn } from "@/lib/cn";
import { useTranslation } from "@/i18n/use-translation";

interface LanguageToggleProps {
  className?: string;
}

/**
 * Language toggle for the Navbar (desktop and mobile).
 * Shows the name of the language that would be activated next:
 * "বাংলা" while English is active, "English" while Bangla is active.
 */
export function LanguageToggle({ className }: LanguageToggleProps) {
  const { language, toggleLanguage } = useTranslation();
  const isBangla = language === "bn";
  const switchLabel = isBangla ? "Switch language to English" : "Switch language to Bangla";
  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={switchLabel}
      title={switchLabel}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest px-3 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className,
      )}
    >
      {isBangla ? "English" : "বাংলা"}
    </button>
  );
}

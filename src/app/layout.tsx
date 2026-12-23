import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fonts } from "@/lib/fonts";
import { AuthProvider } from "@/providers/auth-provider";
import { ToastProvider } from "@/components/ui/toast";
import { LanguageProvider } from "@/i18n/provider";
import { SkipLink } from "@/components/layout/skip-link";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: "KrishiHaat — Farm-to-Home Harvest Pre-Order Platform",
    template: "%s | KrishiHaat",
  },
  description:
    "KrishiHaat — Farm-to-Home Harvest Pre-Order Platform. Discover seasonal produce from verified farmer groups across Bangladesh and reserve your harvest before it reaches the market.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={fonts.map((font) => font.variable).join(" ")}>
      <body className="min-h-screen bg-surface font-body text-body-md text-on-surface antialiased">
        <LanguageProvider>
          <SkipLink />
          <AuthProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

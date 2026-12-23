"use client";

import { useContext } from "react";
import { LanguageContext, type LanguageContextValue } from "./provider";

export function useTranslation(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (context === null) {
    throw new Error("useTranslation must be used within a LanguageProvider");
  }
  return context;
}

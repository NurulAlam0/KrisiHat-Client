import { PT_Sans } from "next/font/google";
import { Crimson_Pro } from "next/font/google";
import { Spline_Sans_Mono } from "next/font/google";
import { Noto_Sans_Bengali } from "next/font/google";

export const crimsonPro = Crimson_Pro({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-crimson-pro",
  display: "swap",
});

export const ptSans = PT_Sans({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pt-sans",
  display: "swap",
});

export const splineSansMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-spline-sans-mono",
  display: "swap",
});

export const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "700"],
  variable: "--font-noto-sans-bengali",
  display: "swap",
});

export const fonts = [crimsonPro, ptSans, splineSansMono, notoSansBengali];

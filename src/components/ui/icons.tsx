import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface IconDefinition {
  filled: boolean;
  content: ReactNode;
}

/*
 * Small inline icon set mirroring the Material Symbols used in the Stitch
 * exports. Icons are local SVGs so no icon font or external request is needed.
 */
const iconDefinitions = {
  group: {
    filled: true,
    content: (
      <path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    ),
  },
  admin_panel_settings: {
    filled: true,
    content: (
      <path d="M12 2 4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3zm0 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
    ),
  },
  dashboard: {
    filled: true,
    content: (
      <>
        <path d="M3 3h8v8H3V3zm10 0h8v5h-8V3zm0 7h8v11h-8V10zM3 13h8v8H3v-8z" />
      </>
    ),
  },
  shopping_bag: {
    filled: true,
    content: (
      <path d="M19 7h-2a5 5 0 0 0-10 0H5l-1 14h16L19 7zM9 7a3 3 0 0 1 6 0H9zm-1 3a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
    ),
  },
  schedule: {
    filled: true,
    content: (
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v4.59l3.2 3.2-1.42 1.42L11 12.41V7h2z" />
    ),
  },
  check_circle: {
    filled: true,
    content: (
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.1 14.2L6.7 12l1.42-1.42 2.78 2.78 5.98-5.98L18.3 8.8l-7.4 7.4z" />
    ),
  },
  logout: {
    filled: true,
    content: (
      <path d="M10 17v-2h4v-2h-4v-2l-4 3 4 3zm9-14H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z" />
    ),
  },
  help: {
    filled: true,
    content: (
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 17h-2v-2h2v2zm2.07-7.75-.9.92C13.45 13 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26A2 2 0 1 0 10 9H8a4 4 0 1 1 7.07 2.25z" />
    ),
  },
  notifications: {
    filled: true,
    content: (
      <path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.91V4a1 1 0 0 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2z" />
    ),
  },
  search_off: {
    filled: true,
    content: (
      <path d="m2.1 2.1 19.8 19.8-1.4 1.4-4.1-4.1A8.5 8.5 0 0 1 4.8 7.7L.7 3.5l1.4-1.4zm6.4 7.8a4.5 4.5 0 0 0 6 6l-6-6zM12 3.5c4.7 0 8.5 3.8 8.5 8.5 0 1.2-.3 2.4-.7 3.4l-1.6-1.6c.2-.6.3-1.2.3-1.8A6.5 6.5 0 0 0 8 6.3L6.6 4.9A8.4 8.4 0 0 1 12 3.5z" />
    ),
  },
  arrow_forward: {
    filled: true,
    content: <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z" />,
  },
  arrow_back: {
    filled: true,
    content: (
      <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
    ),
  },
  verified: {
    filled: true,
    content: (
      <path d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12zm-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z" />
    ),
  },
  verified_user: {
    filled: true,
    content: (
      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
    ),
  },
  agriculture: {
    filled: false,
    content: (
      <>
        <path d="M4 14v-3l2.2-5H12l1.2 5H17l2 3v3" />
        <path d="M4 14h15" />
        <circle cx="7" cy="17.5" r="2.5" />
        <circle cx="17.5" cy="17.5" r="2.5" />
        <path d="M9.5 17.5h5.5M10 10.5h5.2" />
        <path d="M6.2 10.8h4.2" />
      </>
    ),
  },
  lock: {
    filled: true,
    content: (
      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
    ),
  },
  visibility: {
    filled: true,
    content: (
      <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
    ),
  },
  visibility_off: {
    filled: true,
    content: (
      <path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.46-1.18 2.62-2.73 3.44-4.75C21.27 7.61 17 4.5 12 4.5c-1.15 0-2.25.17-3.29.47l2.05 2.05C11.15 7.03 11.56 7 12 7zM2 4.27l2.28 2.28.46.46A11.86 11.86 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.29 4.38-.81l.43.43L18.73 21 20 19.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.31-1.42.53-2.2.53-2.76 0-5-2.24-5-5 0-.78.22-1.53.53-2.2z" />
    ),
  },
  eco: {
    filled: true,
    content: (
      <path d="M6.05 8.05c-2.73 2.73-2.73 7.15-.02 9.88 1.47-3.4 4.09-6.24 7.36-7.93-2.77 2.34-4.71 5.61-5.39 9.32 2.6 1.23 5.8.78 7.95-1.37C19.68 14.24 20 4 20 4S9.76 4.32 6.05 8.05z" />
    ),
  },
  search: {
    filled: true,
    content: (
      <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
    ),
  },
  tune: {
    filled: false,
    content: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
  },
  shopping_basket: {
    filled: false,
    content: (
      <>
        <path d="M5 9h14l-1.4 10.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5 9Z" />
        <path d="M8.5 9 12 4l3.5 5" />
        <path d="M9.5 13v4.5M14.5 13v4.5" />
      </>
    ),
  },
  payments: {
    filled: true,
    content: (
      <path d="M19 14V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-9-1c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm13-6v11c0 1.1-.9 2-2 2H4v-2h17V7h2z" />
    ),
  },
  local_shipping: {
    filled: true,
    content: (
      <path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
    ),
  },
  menu: {
    filled: true,
    content: <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />,
  },
  close: {
    filled: true,
    content: (
      <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
    ),
  },
  expand_more: {
    filled: true,
    content: <path d="M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z" />,
  },
  travel_explore: {
    filled: false,
    content: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
      </>
    ),
  },
  inventory_2: {
    filled: false,
    content: (
      <>
        <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z" />
        <path d="M4 8.5 12 13l8-4.5M12 13v7" />
      </>
    ),
  },
  add_circle: {
    filled: true,
    content: (
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z" />
    ),
  },
  edit: {
    filled: true,
    content: (
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    ),
  },
  delete: {
    filled: true,
    content: (
      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    ),
  },
  cancel: {
    filled: true,
    content: (
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z" />
    ),
  },
  fact_check: {
    filled: false,
    content: (
      <>
        <path d="M6 3h9l4 4v14H6V3Z" />
        <path d="M15 3v4h4" />
        <path d="m9 14 2 2 4-4" />
        <path d="M9 9h4" />
      </>
    ),
  },
  receipt_long: {
    filled: false,
    content: (
      <>
        <path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3Z" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </>
    ),
  },
  home: {
    filled: true,
    content: <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />,
  },
  info: {
    filled: true,
    content: (
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
    ),
  },
  person: {
    filled: true,
    content: (
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    ),
  },
  error_outline: {
    filled: true,
    content: (
      <path d="M11 15h2v2h-2zm0-8h2v6h-2zm1-5C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" />
    ),
  },
  refresh: {
    filled: true,
    content: (
      <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
    ),
  },
  upload: {
    filled: true,
    content: (
      <path d="M5 20h14v-2H5v2zm7-16-5.5 6H10v6h4v-6h3.5L12 4z" />
    ),
  },
  image: {
    filled: true,
    content: (
      <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
    ),
  },
} satisfies Record<string, IconDefinition>;

export type IconName = keyof typeof iconDefinitions;

interface IconProps {
  name: IconName;
  className?: string;
}

export function Icon({ name, className }: IconProps) {
  const definition: IconDefinition = iconDefinitions[name];
  return (
    <svg
      viewBox="0 0 24 24"
      fill={definition.filled ? "currentColor" : "none"}
      stroke={definition.filled ? "none" : "currentColor"}
      strokeWidth={definition.filled ? undefined : 1.8}
      strokeLinecap={definition.filled ? undefined : "round"}
      strokeLinejoin={definition.filled ? undefined : "round"}
      aria-hidden="true"
      focusable="false"
      className={cn("inline-block shrink-0", className ?? "h-5 w-5")}
    >
      {definition.content}
    </svg>
  );
}

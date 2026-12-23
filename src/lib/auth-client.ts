import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import type { auth } from "./auth";

/**
 * Browser auth client for KrishiHaat.
 *
 * Requests go to this app's own BetterAuth route (`/api/auth/*`) on the
 * current origin. The BetterAuth secret and server environment are never
 * referenced here; `import type { auth }` is erased at compile time and only
 * provides additional-field/session type inference.
 */
const browserBaseUrl =
  typeof window !== "undefined" ? window.location.origin : undefined;

export const authClient = createAuthClient({
  ...(browserBaseUrl === undefined ? {} : { baseURL: browserBaseUrl }),
  plugins: [inferAdditionalFields<typeof auth>(), jwtClient()],
});

export type AuthClient = typeof authClient;

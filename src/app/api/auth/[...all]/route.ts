import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

// BetterAuth owns every /api/auth/* route (email/password, Google OAuth,
// session, token and JWKS) in the Next.js server runtime. Node.js is required
// for the MongoDB driver; Next.js API routes run on Node.js by default.
export const { GET, POST } = toNextJsHandler(auth);

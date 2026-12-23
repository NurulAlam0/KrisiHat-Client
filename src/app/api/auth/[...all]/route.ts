import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { connectAuthDatabase } from "@/config/mongodb";

// BetterAuth owns every /api/auth/* route (email/password, Google OAuth,
// session, token and JWKS) in the Next.js server runtime. Node.js is required
// for the MongoDB driver; Next.js API routes run on Node.js by default.
const authHandler = toNextJsHandler(auth);

export async function GET(request: Request) {
  await connectAuthDatabase();
  return authHandler.GET(request);
}

export async function POST(request: Request) {
  await connectAuthDatabase();
  return authHandler.POST(request);
}

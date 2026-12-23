import { authClient } from "./auth-client";

/**
 * Retrieves the current short-lived BetterAuth access token from the Next.js
 * auth route. The token is held only in memory for the duration of a request;
 * nothing is written to localStorage, sessionStorage or cookies by this app.
 */
export class AuthTokenRetrievalError extends Error {
  constructor(message = "Unable to retrieve an access token. Please sign in again.") {
    super(message);
    this.name = "AuthTokenRetrievalError";
  }
}

function looksLikeCompactJwt(token: unknown): token is string {
  return (
    typeof token === "string" &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  );
}

export async function getAccessToken(): Promise<string> {
  try {
    const result = await authClient.token();
    if (result.error || !looksLikeCompactJwt(result.data?.token)) {
      // Deliberately do not include the server error details or token here.
      throw new AuthTokenRetrievalError();
    }
    return result.data.token;
  } catch (error) {
    if (error instanceof AuthTokenRetrievalError) throw error;
    throw new AuthTokenRetrievalError();
  }
}

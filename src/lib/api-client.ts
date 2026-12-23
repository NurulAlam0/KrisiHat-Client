import { AuthTokenRetrievalError, getAccessToken } from "./auth-token";
import { clientEnv } from "./env";

/**
 * Centralized helper for protected Express API requests.
 *
 * Every call obtains a fresh Bearer JWT from `authClient.token()` (via
 * `getAccessToken`) and attaches it only to the configured KrishiHaat API
 * origin. Callers never handle or persist the token themselves.
 */

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly payload: unknown;
  readonly retryAfterSeconds: number | undefined;

  constructor(status: number, message: string, payload: unknown, code?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.payload = payload;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ProtectedApiRequestOptions {
  readonly method?: string;
  readonly body?: unknown;
  readonly headers?: HeadersInit;
  readonly signal?: AbortSignal;
}

export interface ProtectedApiClientDependencies {
  readonly getAccessToken: () => Promise<string>;
  readonly apiUrl: string;
  readonly fetchImpl?: typeof fetch;
}

export interface ProtectedApiClient {
  request<T>(path: string, options?: ProtectedApiRequestOptions): Promise<T>;
}

function buildApiUrl(apiUrl: string, path: string): string {
  const base = apiUrl.replace(/\/+$/, "");
  const relative = path.replace(/^\/+/, "");
  // Never send the Bearer token to a caller-supplied absolute or protocol-relative URL.
  if (
    relative === "" ||
    path.startsWith("//") ||
    /^[a-z][a-z0-9+.-]*:/i.test(relative)
  ) {
    throw new Error("Protected API requests require a path relative to NEXT_PUBLIC_API_URL.");
  }
  return `${base}/${relative}`;
}

function readErrorDetails(payload: unknown): { message?: string; code?: string } {
  if (typeof payload !== "object" || payload === null) return {};
  const record = payload as Record<string, unknown>;
  const message =
    typeof record.message === "string" && record.message.trim() !== ""
      ? record.message
      : undefined;
  const code = typeof record.code === "string" ? record.code : undefined;
  return { ...(message === undefined ? {} : { message }), ...(code === undefined ? {} : { code }) };
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.toLowerCase().includes("application/json")) {
    try {
      return (await response.json()) as unknown;
    } catch {
      return undefined;
    }
  }
  const text = await response.text();
  return text === "" ? undefined : text;
}

function looksLikeCompactJwt(token: unknown): token is string {
  return (
    typeof token === "string" &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  );
}

export function createProtectedApiClient(
  dependencies: ProtectedApiClientDependencies,
): ProtectedApiClient {
  const { getAccessToken: retrieveToken, apiUrl } = dependencies;

  return {
    async request<T>(path: string, options: ProtectedApiRequestOptions = {}): Promise<T> {
      // Throws AuthTokenRetrievalError if the session is missing/expired or the
      // token endpoint is unavailable. No request is sent in that case.
      const token = await retrieveToken();
      if (!looksLikeCompactJwt(token)) {
        throw new AuthTokenRetrievalError();
      }
      const url = buildApiUrl(apiUrl, path);
      const doFetch = dependencies.fetchImpl ?? fetch;

      const headers = new Headers(options.headers);
      headers.set("Accept", "application/json");
      headers.set("Authorization", `Bearer ${token}`);

      let body: BodyInit | undefined;
      if (options.body !== undefined && options.body !== null) {
        if (options.body instanceof FormData) {
          body = options.body;
        } else {
          if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }
      }

      const response = await doFetch(url, {
        method: options.method ?? (body === undefined ? "GET" : "POST"),
        headers,
        body,
        signal: options.signal,
        cache: "no-store",
      });

      const payload = await parseResponse(response);
      if (!response.ok) {
        const details = readErrorDetails(payload);
        const retryAfterHeader = response.headers.get("Retry-After");
        const retryAfterSeconds =
          retryAfterHeader !== null && /^[1-9]\d*$/.test(retryAfterHeader)
            ? Number(retryAfterHeader)
            : undefined;
        throw new ApiRequestError(
          response.status,
          details.message ?? `Request failed with status ${response.status}.`,
          payload,
          details.code,
          retryAfterSeconds,
        );
      }
      return payload as T;
    },
  };
}

const defaultProtectedApiClient = createProtectedApiClient({
  getAccessToken,
  apiUrl: clientEnv.apiUrl,
});

export function protectedApiRequest<T>(
  path: string,
  options: ProtectedApiRequestOptions = {},
): Promise<T> {
  return defaultProtectedApiClient.request<T>(path, options);
}

/**
 * Centralized helper for public (unauthenticated) Express API requests.
 *
 * No Bearer token is attached. Used for public batch discovery so that
 * browsing harvests does not require a signed-in session.
 */

export interface PublicApiRequestOptions {
  readonly method?: string;
  readonly body?: unknown;
  readonly headers?: HeadersInit;
  readonly signal?: AbortSignal;
}

export interface PublicApiClientDependencies {
  readonly apiUrl: string;
  readonly fetchImpl?: typeof fetch;
}

export interface PublicApiClient {
  request<T>(path: string, options?: PublicApiRequestOptions): Promise<T>;
}

export function createPublicApiClient(
  dependencies: PublicApiClientDependencies,
): PublicApiClient {
  const { apiUrl } = dependencies;

  return {
    async request<T>(path: string, options: PublicApiRequestOptions = {}): Promise<T> {
      const url = buildApiUrl(apiUrl, path);
      const doFetch = dependencies.fetchImpl ?? fetch;

      const headers = new Headers(options.headers);
      headers.set("Accept", "application/json");

      let body: BodyInit | undefined;
      if (options.body !== undefined && options.body !== null) {
        if (options.body instanceof FormData) {
          body = options.body;
        } else {
          if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }
      }

      const response = await doFetch(url, {
        method: options.method ?? (body === undefined ? "GET" : "POST"),
        headers,
        body,
        signal: options.signal,
        cache: "no-store",
      });

      const payload = await parseResponse(response);
      if (!response.ok) {
        const details = readErrorDetails(payload);
        throw new ApiRequestError(
          response.status,
          details.message ?? `Request failed with status ${response.status}.`,
          payload,
          details.code,
        );
      }
      return payload as T;
    },
  };
}

const defaultPublicApiClient = createPublicApiClient({
  apiUrl: clientEnv.apiUrl,
});

export function publicApiRequest<T>(
  path: string,
  options: PublicApiRequestOptions = {},
): Promise<T> {
  return defaultPublicApiClient.request<T>(path, options);
}

export { AuthTokenRetrievalError, getAccessToken };

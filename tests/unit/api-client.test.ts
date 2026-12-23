import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiRequestError,
  AuthTokenRetrievalError,
  createProtectedApiClient,
} from "../../src/lib/api-client";

const SAMPLE_TOKEN = "eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ1c2VyIn0.c2lnbmF0dXJl";

interface CapturedRequest {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

function makeClient(options: {
  readonly token?: () => Promise<string>;
  readonly apiUrl?: string;
  readonly respond?: (url: string, init: RequestInit | undefined) => Response | Promise<Response>;
}) {
  const captured: CapturedRequest[] = [];
  const client = createProtectedApiClient({
    getAccessToken: options.token ?? (async () => SAMPLE_TOKEN),
    apiUrl: options.apiUrl ?? "http://localhost:5000/api",
    fetchImpl: (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      captured.push({ url, init });
      return Promise.resolve(
        options.respond
          ? options.respond(url, init)
          : new Response(JSON.stringify({ ok: true }), {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
      );
    },
  });
  return { client, captured };
}

function headerValue(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers).get(name);
}

test("protected API requests attach a fresh Bearer token to the configured API origin", async () => {
  let tokenCalls = 0;
  const tokens = ["token-one", "token-two"].map(
    (part) => `eyJhbGciOiJFZERTQSJ9.${part}.c2lnbmF0dXJl`,
  );
  const { client, captured } = makeClient({
    token: async () => tokens[tokenCalls++] ?? tokens[1]!,
  });

  const first = await client.request<{ ok: boolean }>("/health");
  assert.deepEqual(first, { ok: true });
  assert.equal(captured[0]?.url, "http://localhost:5000/api/health");
  assert.equal(headerValue(captured[0]?.init, "Authorization"), `Bearer ${tokens[0]}`);
  assert.equal(headerValue(captured[0]?.init, "Accept"), "application/json");
  assert.equal(captured[0]?.init?.cache, "no-store");
  assert.equal(captured[0]?.init?.method, "GET");

  await client.request("/crops", { body: { name: "Rice" } });
  assert.equal(captured[1]?.url, "http://localhost:5000/api/crops");
  assert.equal(headerValue(captured[1]?.init, "Authorization"), `Bearer ${tokens[1]}`);
  assert.equal(headerValue(captured[1]?.init, "Content-Type"), "application/json");
  assert.equal(captured[1]?.init?.body, JSON.stringify({ name: "Rice" }));
  assert.equal(captured[1]?.init?.method, "POST");
  assert.equal(tokenCalls, 2);
});

test("protected API requests use the method and JSON body they specify", async () => {
  const { client, captured } = makeClient({});
  await client.request("/orders/123", { method: "PATCH", body: { status: "confirmed" } });
  assert.equal(captured[0]?.url, "http://localhost:5000/api/orders/123");
  assert.equal(captured[0]?.init?.method, "PATCH");
  assert.equal(captured[0]?.init?.body, JSON.stringify({ status: "confirmed" }));
});

test("Bearer tokens are never sent to arbitrary paths or other origins", async () => {
  for (const unsafePath of [
    "",
    "/",
    "https://evil.example/collect",
    "http://localhost:5001/api/health",
    "//evil.example/collect",
    "javascript:alert(1)",
  ]) {
    const { client, captured } = makeClient({});
    await assert.rejects(() => client.request(unsafePath), /path relative to NEXT_PUBLIC_API_URL/);
    assert.equal(captured.length, 0, unsafePath);
  }
  // Leading slashes are normalized so callers may pass "/orders" or "orders",
  // while protocol-relative URLs ("//evil.example/...") are rejected.
  const { client, captured } = makeClient({});
  await assert.rejects(() => client.request("//evil.example/collect"));
  assert.equal(captured.length, 0);
});

test("token retrieval failure prevents the API request and surfaces a typed error", async () => {
  let called = false;
  const client = createProtectedApiClient({
    getAccessToken: async () => {
      throw new AuthTokenRetrievalError();
    },
    apiUrl: "http://localhost:5000/api",
    fetchImpl: () => {
      called = true;
      return Promise.resolve(new Response(null, { status: 200 }));
    },
  });
  await assert.rejects(() => client.request("/orders"), AuthTokenRetrievalError);
  assert.equal(called, false);
});

test("malformed tokens are rejected before sending a request", async () => {
  for (const token of ["", "not-a-jwt", "a.b", "a.b.c.d", "Bearer x.y.z"]) {
    let called = false;
    const client = createProtectedApiClient({
      getAccessToken: async () => token,
      apiUrl: "http://localhost:5000/api",
      fetchImpl: () => {
        called = true;
        return Promise.resolve(new Response(null, { status: 200 }));
      },
    });
    await assert.rejects(() => client.request("/orders"), AuthTokenRetrievalError);
    assert.equal(called, false, token);
  }
});

test("API errors include status, server message and code without hiding the payload", async () => {
  const { client } = makeClient({
    respond: () =>
      new Response(JSON.stringify({ message: "Order not found", code: "ORDER_NOT_FOUND" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }),
  });
  let caught: unknown;
  try {
    await client.request("/orders/missing");
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof ApiRequestError);
  assert.equal(caught.status, 404);
  assert.equal(caught.code, "ORDER_NOT_FOUND");
  assert.equal(caught.message, "Order not found");
  assert.deepEqual(caught.payload, { message: "Order not found", code: "ORDER_NOT_FOUND" });
});

test("non-JSON errors and empty successes are handled safely", async () => {
  const failing = makeClient({
    respond: () => new Response("upstream unavailable", { status: 503, headers: { "content-type": "text/plain" } }),
  });
  await assert.rejects(
    () => failing.client.request("/orders"),
    (error: unknown) => error instanceof ApiRequestError && error.status === 503 && error.message.includes("503"),
  );

  const empty = makeClient({
    respond: () => new Response(null, { status: 204 }),
  });
  assert.equal(await empty.client.request("/orders/1"), undefined);

  const invalidJson = makeClient({
    respond: () => new Response("{broken", { status: 200, headers: { "content-type": "application/json" } }),
  });
  assert.equal(await invalidJson.client.request("/orders/1"), undefined);
});

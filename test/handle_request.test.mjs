import assert from "node:assert/strict";
import test from "node:test";

import { handleRequest } from "../src/handle_request.js";

test("proxies Gemini v1beta model listing with x-goog-api-key", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamRequest;

  globalThis.fetch = async (url, init) => {
    upstreamRequest = { url: String(url), init };
    return Response.json({ models: [{ name: "models/gemini-test" }] });
  };

  try {
    const response = await handleRequest(new Request("https://proxy.example/v1beta/models", {
      headers: { "x-goog-api-key": "test-key" },
    }));

    assert.equal(response.status, 200);
    assert.equal(upstreamRequest.url, "https://generativelanguage.googleapis.com/v1beta/models");
    assert.equal(upstreamRequest.init.headers.get("x-goog-api-key"), "test-key");
    assert.deepEqual(await response.json(), {
      models: [{ name: "models/gemini-test" }],
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("keeps OpenAI v1 model listing compatible", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamRequest;

  globalThis.fetch = async (url, init) => {
    upstreamRequest = { url: String(url), init };
    return Response.json({
      models: [{ name: "models/gemini-test" }],
    });
  };

  try {
    const response = await handleRequest(new Request("https://proxy.example/v1/models", {
      headers: { Authorization: "Bearer test-key" },
    }));

    assert.equal(upstreamRequest.url, "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000");
    assert.equal(upstreamRequest.init.headers["x-goog-api-key"], "test-key");
    assert.deepEqual(await response.json(), {
      object: "list",
      data: [{
        id: "gemini-test",
        object: "model",
        created: 0,
        owned_by: "",
      }],
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("selects one key from Gemini query authentication", async () => {
  const originalFetch = globalThis.fetch;
  const originalRandom = Math.random;
  let upstreamUrl;

  Math.random = () => 0.75;
  globalThis.fetch = async (url) => {
    upstreamUrl = String(url);
    return Response.json({ models: [] });
  };

  try {
    await handleRequest(new Request("https://proxy.example/v1/models?key=first-key,second-key"));
    assert.equal(upstreamUrl, "https://generativelanguage.googleapis.com/v1/models?key=second-key");
  } finally {
    Math.random = originalRandom;
    globalThis.fetch = originalFetch;
  }
});

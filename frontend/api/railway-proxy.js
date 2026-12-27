import { Readable } from "node:stream";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(request, response) {
  const backendBase = (process.env.RAILWAY_BACKEND_URL || "").trim().replace(/\/+$/, "");
  if (!backendBase) {
    return response.status(503).json({
      error: "Backend service URL is not configured (RAILWAY_BACKEND_URL).",
    });
  }

  let targetUrl;
  try {
    const incomingUrl = new URL(request.url || "/", "http://localhost");
    const proxyPath = incomingUrl.searchParams.get("__proxyPath");
    incomingUrl.searchParams.delete("__proxyPath");
    const targetPath = proxyPath
      ? `${proxyPath}${incomingUrl.search}`
      : `${incomingUrl.pathname}${incomingUrl.search}`;
    targetUrl = new URL(targetPath, `${backendBase}/`);
  } catch {
    return response.status(500).json({ error: "Invalid RAILWAY_BACKEND_URL configuration." });
  }

  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (!value) continue;
    const lower = key.toLowerCase();
    if (["host", "connection", "content-length", "transfer-encoding"].includes(lower)) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : String(value));
  }

  const method = (request.method || "GET").toUpperCase();
  const hasBody = !["GET", "HEAD"].includes(method);

  let upstream;
  try {
    upstream = await fetch(targetUrl, {
      method,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(25000),
      ...(hasBody ? { body: Readable.toWeb(request), duplex: "half" } : {}),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return response.status(timedOut ? 504 : 502).json({
      error: timedOut ? "Backend request timed out." : "Unable to reach the backend service.",
    });
  }

  response.status(upstream.status);

  const setCookies = typeof upstream.headers.getSetCookie === "function"
    ? upstream.headers.getSetCookie()
    : [];
  if (setCookies.length) {
    response.setHeader("set-cookie", setCookies);
  }

  for (const [key, value] of upstream.headers.entries()) {
    const lower = key.toLowerCase();
    if (["set-cookie", "transfer-encoding", "content-encoding", "connection"].includes(lower)) continue;
    response.setHeader(key, value);
  }

  const buffer = Buffer.from(await upstream.arrayBuffer());
  response.send(buffer);
}

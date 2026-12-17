import { subscribe } from "node:diagnostics_channel";
import type { IncomingMessage, ServerResponse } from "node:http";
import { httpRequests, httpRequestDuration } from "@/lib/metrics";

// Label route dibatasi agar jumlah time series tidak membengkak
function routeLabel(url = "/") {
  const path = url.split("?")[0];
  if (path === "/" || path === "/todos" || path === "/api/metrics") return path;
  return path.startsWith("/_next/") ? "/_next" : "other";
}

const globalForHttp = globalThis as unknown as { httpMetrics?: boolean };

export function startHttpMetrics() {
  if (globalForHttp.httpMetrics) return;
  globalForHttp.httpMetrics = true;

  subscribe("http.server.request.start", (message) => {
    const { request, response } = message as {
      request: IncomingMessage;
      response: ServerResponse;
    };
    const route = routeLabel(request.url);
    if (route === "/api/metrics") return; // abaikan scrape Prometheus

    const method = request.method ?? "GET";
    const end = httpRequestDuration.startTimer({ method, route });

    response.once("close", () => {
      httpRequests.inc({ method, route, status_code: response.statusCode });
      end();
    });
  });
}

import client from "prom-client";

function createMetrics() {
  const register = new client.Registry();

  register.setDefaultLabels({
    app: "tugas-devops",
  });

  client.collectDefaultMetrics({
    register,
    prefix: "app_",
  });

  // HTTP request metrics
  const httpRequests = new client.Counter({
    name: "app_http_requests_total",
    help: "Total HTTP requests",
    labelNames: ["method", "route", "status_code"],
    registers: [register],
  });

  const httpRequestDuration = new client.Histogram({
    name: "app_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route"],
    buckets: [0.005, 0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
    registers: [register],
  });

  // Database metrics
  const databaseOperations = new client.Counter({
    name: "app_database_operations_total",
    help: "Total database operations",
    labelNames: ["operation", "status"],
    registers: [register],
  });

  const databaseDuration = new client.Histogram({
    name: "app_database_operation_duration_seconds",
    help: "Database operation duration",
    labelNames: ["operation"],
    buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2],
    registers: [register],
  });

  return {
    register,
    httpRequests,
    httpRequestDuration,
    databaseOperations,
    databaseDuration,
  };
}

// instrumentation, route handler, dan server action bisa berada di bundle
// berbeda, jadi registry disimpan di globalThis agar datanya sama.
const globalForMetrics = globalThis as unknown as {
  metrics: ReturnType<typeof createMetrics> | undefined;
};

export const {
  register,
  httpRequests,
  httpRequestDuration,
  databaseOperations,
  databaseDuration,
} = (globalForMetrics.metrics ??= createMetrics());

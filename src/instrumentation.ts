export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startHttpMetrics } = await import("@/lib/http-metrics");
    startHttpMetrics();
  }
}

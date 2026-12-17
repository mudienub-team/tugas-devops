import { connection, NextResponse } from "next/server";
import client from "prom-client";
import { register, databaseOperations, databaseDuration } from "@/lib/metrics";

const MAX_DURATION = 180;

// ==========================================
// PROMETHEUS DEMO METRICS
// ==========================================

function createDemoMetrics() {
  const demoRequests = new client.Counter({
    name: "demo_requests_total",
    help: "Total simulated demo requests",
    labelNames: ["phase"],
    registers: [register],
  });

  const demoErrors = new client.Counter({
    name: "demo_errors_total",
    help: "Total simulated demo errors",
    labelNames: ["phase"],
    registers: [register],
  });

  const activeUsers = new client.Gauge({
    name: "demo_active_users",
    help: "Simulated active users",
    registers: [register],
  });

  const workload = new client.Gauge({
    name: "demo_workload_level",
    help: "Current simulated workload level (0-100)",
    registers: [register],
  });

  const cpuWorkDuration = new client.Histogram({
    name: "demo_cpu_work_duration_seconds",
    help: "Actual CPU workload execution duration",
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.2],
    registers: [register],
  });

  const requestDuration = new client.Histogram({
    name: "demo_request_duration_seconds",
    help: "Simulated request latency",
    labelNames: ["phase"],
    buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2],
    registers: [register],
  });

  return {
    demoRequests,
    demoErrors,
    activeUsers,
    workload,
    cpuWorkDuration,
    requestDuration,
  };
}

// Prevent duplicate metric registration during hot reload.
const globalForDemo = globalThis as typeof globalThis & {
  demoMetrics?: ReturnType<typeof createDemoMetrics>;
  demoState?: {
    isRunning: boolean;
    startedAt: number | null;
    interval: ReturnType<typeof setInterval> | null;
    ticks: number;
  };
};

const metrics = (globalForDemo.demoMetrics ??= createDemoMetrics());

const state = (globalForDemo.demoState ??= {
  isRunning: false,
  startedAt: null,
  interval: null,
  ticks: 0,
});

// ==========================================
// WORKLOAD PROFILE
// ==========================================

type Phase = "warmup" | "ramp_up" | "peak" | "cooldown" | "recovery" | "idle";

function getWorkload(elapsed: number) {
  if (elapsed < 20) {
    return {
      phase: "warmup" as Phase,
      requests: 1,
      users: 2,
      level: 5,
    };
  }

  if (elapsed < 50) {
    const progress = (elapsed - 20) / 30;

    return {
      phase: "ramp_up" as Phase,
      requests: Math.round(2 + progress * 10),
      users: Math.round(5 + progress * 35),
      level: Math.round(10 + progress * 60),
    };
  }

  if (elapsed < 80) {
    return {
      phase: "peak" as Phase,
      requests: 16,
      users: 50,
      level: 100,
    };
  }

  if (elapsed < 110) {
    const progress = (elapsed - 80) / 30;

    return {
      phase: "cooldown" as Phase,
      requests: Math.round(16 - progress * 13),
      users: Math.round(50 - progress * 40),
      level: Math.round(100 - progress * 80),
    };
  }

  if (elapsed < 150) {
    const progress = (elapsed - 110) / 40;

    return {
      phase: "recovery" as Phase,
      requests: Math.round(2 + progress * 4),
      users: Math.round(5 + progress * 10),
      level: Math.round(10 + progress * 20),
    };
  }

  return {
    phase: "idle" as Phase,
    requests: 1,
    users: 1,
    level: 5,
  };
}

// ==========================================
// CPU WORKLOAD
// ==========================================

function simulateCpuWork(durationMs: number) {
  const end = performance.now() + durationMs;

  let value = 0;

  while (performance.now() < end) {
    value += Math.sqrt(Math.random() * 10000);
  }

  return value;
}

// ==========================================
// SIMULATION ENGINE
// ==========================================

function getElapsed() {
  if (!state.startedAt) return 0;

  return Math.min(
    Math.floor((Date.now() - state.startedAt) / 1000),
    MAX_DURATION,
  );
}

function getStatus() {
  const elapsed = state.isRunning ? getElapsed() : 0;
  const profile = getWorkload(elapsed);

  return {
    isRunning: state.isRunning,
    startedAt: state.startedAt,
    elapsedSeconds: state.startedAt
      ? Math.min(
          Math.floor((Date.now() - state.startedAt) / 1000),
          MAX_DURATION,
        )
      : 0,
    duration: MAX_DURATION,
    phase: state.isRunning ? profile.phase : "stopped",
    workload: state.isRunning ? profile.level : 0,
    activeUsers: state.isRunning ? profile.users : 0,
  };
}

function stopSimulation() {
  if (state.interval) {
    clearInterval(state.interval);
  }

  state.interval = null;
  state.isRunning = false;

  metrics.activeUsers.set(0);
  metrics.workload.set(0);
}

function runSimulationTick() {
  if (!state.isRunning) return;

  const elapsed = getElapsed();

  if (elapsed >= MAX_DURATION) {
    stopSimulation();
    return;
  }

  const profile = getWorkload(elapsed);

  state.ticks++;

  metrics.activeUsers.set(profile.users);
  metrics.workload.set(profile.level);

  // Generate simulated HTTP requests.
  metrics.demoRequests.inc({ phase: profile.phase }, profile.requests);

  // Generate actual bounded CPU activity.
  const cpuMs = 10 + profile.level * 0.5;
  const cpuTimer = metrics.cpuWorkDuration.startTimer();

  simulateCpuWork(cpuMs);

  cpuTimer();

  // Generate simulated database operations.
  const dbCount = Math.max(1, Math.floor(profile.requests / 2));

  for (let i = 0; i < dbCount; i++) {
    const dbLatency = 0.01 + Math.random() * (profile.level / 100) * 0.15;

    databaseOperations.inc({
      operation: "demo_select",
      status: "success",
    });

    databaseDuration.observe(
      {
        operation: "demo_select",
      },
      dbLatency,
    );
  }

  // Generate latency variations.
  for (let i = 0; i < profile.requests; i++) {
    const latency = 0.015 + Math.random() * (profile.level / 100) * 0.4;

    metrics.requestDuration.observe({ phase: profile.phase }, latency);
  }

  // Occasional simulated errors during peak.
  if (profile.phase === "peak" && state.ticks % 11 === 0) {
    metrics.demoErrors.inc({
      phase: profile.phase,
    });
  }
}

function startSimulation() {
  if (state.isRunning) {
    return getStatus();
  }

  state.isRunning = true;
  state.startedAt = Date.now();
  state.ticks = 0;

  // First workload immediately.
  runSimulationTick();

  state.interval = setInterval(() => {
    runSimulationTick();
  }, 1000);

  return getStatus();
}

// ==========================================
// API HANDLERS
// ==========================================

export async function GET() {
  await connection();

  return NextResponse.json(getStatus(), {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.action === "start") {
      const result = startSimulation();

      return NextResponse.json(result);
    }

    if (body.action === "stop") {
      stopSimulation();

      return NextResponse.json({
        ...getStatus(),
        message: "Simulation stopped",
      });
    }

    return NextResponse.json(
      { message: "Invalid action. Use start or stop." },
      { status: 400 },
    );
  } catch {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
}

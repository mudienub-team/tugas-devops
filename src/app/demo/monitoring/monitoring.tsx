"use client";

import { useEffect, useState } from "react";

type MonitoringStatus = {
  isRunning: boolean;
  startedAt: number | null;
  elapsedSeconds: number;
  duration: number;
  phase: string;
  workload: number;
  activeUsers: number;
};

const INITIAL_STATUS: MonitoringStatus = {
  isRunning: false,
  startedAt: null,
  elapsedSeconds: 0,
  duration: 180,
  phase: "stopped",
  workload: 0,
  activeUsers: 0,
};

const PHASE_LABELS: Record<string, string> = {
  warmup: "Warm Up",
  ramp_up: "Ramp Up",
  peak: "Peak Load",
  cooldown: "Cooldown",
  recovery: "Recovery",
  idle: "Idle",
  stopped: "Stopped",
};

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  return [hours, minutes, secs]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export default function MonitoringDemo() {
  const [status, setStatus] = useState<MonitoringStatus>(INITIAL_STATUS);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Fetch current server state.
  useEffect(() => {
    let mounted = true;

    async function fetchStatus() {
      try {
        const response = await fetch("/api/demo/monitoring", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to fetch status");
        }

        const data: MonitoringStatus = await response.json();

        if (mounted) {
          setStatus(data);
        }
      } catch {
        if (mounted) {
          setError("Tidak dapat terhubung ke server.");
        }
      }
    }

    fetchStatus();

    return () => {
      mounted = false;
    };
  }, []);

  // Update timer and synchronize server status.
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!status.isRunning || !status.startedAt) return;

      const elapsed = Math.min(
        Math.floor((Date.now() - status.startedAt) / 1000),
        status.duration,
      );

      setStatus((current) => ({
        ...current,
        elapsedSeconds: elapsed,
      }));

      if (elapsed >= status.duration) {
        try {
          const response = await fetch("/api/demo/monitoring", {
            cache: "no-store",
          });

          if (response.ok) {
            setStatus(await response.json());
          }
        } catch {
          // Keep the last known status.
        }
      }
    }, 500);

    return () => clearInterval(timer);
  }, [status.isRunning, status.startedAt, status.duration]);

  // Synchronize phase and workload from server.
  useEffect(() => {
    if (!status.isRunning) return;

    const sync = setInterval(async () => {
      try {
        const response = await fetch("/api/demo/monitoring", {
          cache: "no-store",
        });

        if (response.ok) {
          setStatus(await response.json());
        }
      } catch {
        // Ignore temporary network errors.
      }
    }, 2000);

    return () => clearInterval(sync);
  }, [status.isRunning]);

  async function handleAction(action: "start" | "stop") {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/demo/monitoring", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message ?? "Request failed");
      }

      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  const progress = Math.min(
    (status.elapsedSeconds / status.duration) * 100,
    100,
  );

  const running = status.isRunning;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-5 py-12">
      <div className="mx-auto max-w-2xl space-y-8">
        {/* Header */}
        <header className="space-y-2">
          <div className="text-sm font-medium text-blue-400">
            DEVOPS / MONITORING
          </div>

          <h1 className="text-3xl font-bold tracking-tight">Monitoring Demo</h1>

          <p className="text-sm text-slate-400">
            Simulate application workloads and observe real-time metrics in
            Grafana.
          </p>
        </header>

        {/* Timer */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center space-y-5">
          <div className="flex justify-center">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                running
                  ? "bg-emerald-500/10 text-emerald-400"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {running ? "● RUNNING" : "● STOPPED"}
            </span>
          </div>

          <div className="text-6xl font-bold font-mono tracking-tight tabular-nums">
            {formatTime(status.elapsedSeconds)}
          </div>

          <div className="text-sm text-slate-400">
            {PHASE_LABELS[status.phase] ?? status.phase}
          </div>

          {/* Progress */}
          <div className="space-y-2">
            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex justify-between text-xs text-slate-500">
              <span>00:00</span>
              <span>03:00</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex justify-center gap-3 pt-3">
            <button
              onClick={() => handleAction("start")}
              disabled={loading || running}
              className="rounded-lg bg-emerald-600 px-8 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ▶ Play
            </button>

            <button
              onClick={() => handleAction("stop")}
              disabled={loading || !running}
              className="rounded-lg bg-red-600 px-8 py-3 font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ■ Stop
            </button>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}
        </section>

        {/* Live stats */}
        <section className="grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Workload Level</p>

            <p className="mt-2 text-3xl font-bold">{status.workload}%</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Active Users</p>

            <p className="mt-2 text-3xl font-bold">{status.activeUsers}</p>
          </div>
        </section>

        {/* Instructions */}
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3">
          <h2 className="font-semibold">Monitoring Instructions</h2>

          <ol className="list-decimal list-inside space-y-2 text-sm text-slate-400">
            <li>Open Grafana dashboard.</li>
            <li>Open Prometheus metrics dashboard.</li>
            <li>Return here and press Play.</li>
            <li>Observe CPU, HTTP requests, latency and database metrics.</li>
            <li>Wait for the workload to return to normal.</li>
          </ol>
        </section>

        <footer className="text-center text-xs text-slate-600">
          Monitoring Demo Simulator · Next.js + Prometheus + Grafana
        </footer>
      </div>
    </main>
  );
}

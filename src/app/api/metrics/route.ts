import { connection, NextResponse } from "next/server";
import { register } from "@/lib/metrics";

export async function GET() {
  // cacheComponents: pastikan dijalankan per request, bukan saat build
  await connection();

  const metrics = await register.metrics();

  return new NextResponse(metrics, {
    headers: {
      "Content-Type": register.contentType,
      "Cache-Control": "no-store",
    },
  });
}

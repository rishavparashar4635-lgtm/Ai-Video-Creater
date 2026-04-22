import { NextResponse } from "next/server";

/** Lightweight route so `/api/health` exists on the Next app (proxied `/api/*` still targets the backend). */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "next",
    note: "App API: use /api/auth/*, /api/videos/*, etc. via rewrites to BACKEND_URL (see next.config.mjs).",
  });
}

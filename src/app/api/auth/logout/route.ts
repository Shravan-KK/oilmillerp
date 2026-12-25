import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/core/auth/session";

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { status: 200 });
}

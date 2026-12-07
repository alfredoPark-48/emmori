import { NextResponse } from "next/server";
import { clearSessionCookie } from "../_shared";

export async function POST() {
  return clearSessionCookie(NextResponse.json({ user: null }));
}

import type { NextRequest } from "next/server";
import { clearAuthCookie } from "@/lib/auth";
import { sendSuccess } from "@/lib/response";

export async function POST(_request: NextRequest) {
  await clearAuthCookie();
  return sendSuccess({ message: "Logged out" });
}

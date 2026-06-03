import type { NextResponse } from "next/server";
import { verifyAuthCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendSingleError, sendSuccess } from "@/lib/response";

export async function GET(): Promise<NextResponse> {
  const payload = await verifyAuthCookie();
  if (!payload) {
    return sendSingleError("Unauthorized", 401);
  }

  const admin = await prisma.admin.findUnique({
    where: { id: payload.adminId },
    select: { id: true, username: true, name: true },
  });

  if (!admin) {
    return sendSingleError("Admin not found", 401);
  }

  return sendSuccess(admin);
}

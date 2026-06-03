import type { NextResponse } from "next/server";
import { setAuthCookie, signToken, verifyAuthCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendSingleError, sendSuccess } from "@/lib/response";

export async function POST(): Promise<NextResponse> {
  const payload = await verifyAuthCookie();
  if (!payload) {
    return sendSingleError("Unauthorized", 401);
  }

  const admin = await prisma.admin.findUnique({
    where: { id: payload.adminId },
    select: { id: true },
  });

  if (!admin) {
    return sendSingleError("Admin not found", 401);
  }

  const token = await signToken(admin.id);
  await setAuthCookie(token);

  return sendSuccess({ token });
}

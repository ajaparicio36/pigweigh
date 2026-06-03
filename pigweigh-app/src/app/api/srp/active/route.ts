import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendSingleError, sendSuccess } from "@/lib/response";

export async function GET(): Promise<NextResponse> {
  const active = await prisma.srpRecord.findFirst({
    where: { isActive: true, endDate: null },
    orderBy: { startDate: "desc" },
    include: { createdBy: { select: { id: true, name: true } } },
  });

  if (!active) {
    return sendSingleError("No active SRP record found", 404);
  }

  return sendSuccess(active);
}

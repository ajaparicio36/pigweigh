import type { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendSingleError, sendSuccess } from "@/lib/response";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;

  const record = await prisma.srpRecord.findUnique({
    where: { id },
    include: { createdBy: { select: { id: true, name: true } } },
  });

  if (!record) {
    return sendSingleError("SRP record not found", 404, "id");
  }

  return sendSuccess(record);
}

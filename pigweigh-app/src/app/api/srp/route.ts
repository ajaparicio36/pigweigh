import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendError, sendSingleError, sendSuccess } from "@/lib/response";

const ListSrpQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

const CreateSrpBody = z.object({
  price: z.number().positive(),
  reference: z.string().min(1),
  startDate: z.string().datetime(),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const parsed = ListSrpQuery.safeParse(Object.fromEntries(searchParams));

  if (!parsed.success) {
    return sendError(
      parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
      422,
    );
  }

  const { page, limit, isActive, from, to } = parsed.data;

  const where: Record<string, unknown> = {};
  if (isActive !== undefined) {
    where.isActive = isActive;
  }
  if (from || to) {
    where.startDate = {};
    if (from) (where.startDate as Record<string, string>).gte = from;
    if (to) (where.startDate as Record<string, string>).lte = to;
  }

  const [items, total] = await Promise.all([
    prisma.srpRecord.findMany({
      where,
      orderBy: { startDate: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { createdBy: { select: { id: true, name: true } } },
    }),
    prisma.srpRecord.count({ where }),
  ]);

  return sendSuccess({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const adminId = request.headers.get("x-admin-id");
  if (!adminId) {
    return sendSingleError("Unauthorized", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateSrpBody.safeParse(body);

  if (!parsed.success) {
    return sendError(
      parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
      422,
    );
  }

  const { price, reference, startDate } = parsed.data;

  const newRecord = await prisma.$transaction(async (tx) => {
    const active = await tx.srpRecord.findFirst({
      where: { isActive: true, endDate: null },
      orderBy: { startDate: "desc" },
    });

    if (active) {
      await tx.srpRecord.update({
        where: { id: active.id },
        data: { endDate: new Date(startDate), isActive: false },
      });
    }

    return tx.srpRecord.create({
      data: {
        price,
        reference,
        startDate: new Date(startDate),
        isActive: true,
        createdById: adminId,
      },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  });

  return sendSuccess(newRecord, 201);
}

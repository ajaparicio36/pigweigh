import bcrypt from "bcrypt";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setAuthCookie, signToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendSingleError, sendSuccess } from "@/lib/response";

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);

  if (!parsed.success) {
    return sendSingleError("Invalid credentials", 401);
  }

  const { username, password } = parsed.data;

  const admin = await prisma.admin.findUnique({ where: { username } });
  if (!admin) {
    return sendSingleError("Invalid credentials", 401);
  }

  const valid = await bcrypt.compare(password, admin.password);
  if (!valid) {
    return sendSingleError("Invalid credentials", 401);
  }

  const token = await signToken(admin.id);
  await setAuthCookie(token);

  return sendSuccess(
    {
      token,
      admin: { id: admin.id, username: admin.username, name: admin.name },
    },
    201,
  );
}

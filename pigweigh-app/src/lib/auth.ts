import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME = "pwtoken";
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-secret-change-me",
);
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? "7d";

function parseDuration(duration: string): string {
  const match = duration.match(/^(\d+)([dhms])$/);
  if (!match) return "7d";
  const num = Number.parseInt(match[1], 10);
  const unit = match[2];
  const seconds: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return `${num * (seconds[unit] ?? 86400)}s`;
}

export async function signToken(adminId: string): Promise<string> {
  const expires = parseDuration(JWT_EXPIRES_IN);
  return new SignJWT({ adminId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(JWT_SECRET);
}

export async function verifyToken(
  token: string,
): Promise<{ adminId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const adminId = payload.adminId;
    if (typeof adminId !== "string") return null;
    return { adminId };
  } catch {
    return null;
  }
}

export async function setAuthCookie(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function getAuthCookie(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(COOKIE_NAME)?.value;
}

export async function verifyAuthCookie(): Promise<{ adminId: string } | null> {
  const token = await getAuthCookie();
  if (!token) return null;
  return verifyToken(token);
}

export async function clearAuthCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

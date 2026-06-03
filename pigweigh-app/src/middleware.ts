import { type NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";

const PROTECTED_PREFIXES = ["/admin", "/api/srp"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );
  if (!isProtected) return NextResponse.next();

  if (pathname.startsWith("/api/srp") && request.method === "GET") {
    return NextResponse.next();
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : request.cookies.get("pwtoken")?.value;

  if (!token) {
    return NextResponse.json(
      { data: null, errors: [{ message: "Unauthorized" }] },
      { status: 401 },
    );
  }

  const payload = await verifyToken(token);
  if (!payload) {
    return NextResponse.json(
      { data: null, errors: [{ message: "Invalid or expired token" }] },
      { status: 401 },
    );
  }

  const response = NextResponse.next();
  response.headers.set("x-admin-id", payload.adminId);
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/srp/:path*"],
};

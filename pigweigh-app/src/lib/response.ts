import { NextResponse } from "next/server";

export type ApiError = { field?: string; message: string };
export type ApiResponse<T> = { data: T; errors: ApiError[] };

export function sendSuccess<T>(
  data: T,
  status = 200,
): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ data, errors: [] }, { status });
}

export function sendError(
  errors: ApiError[],
  status = 422,
): NextResponse<ApiResponse<null>> {
  return NextResponse.json({ data: null, errors }, { status });
}

export function sendSingleError(
  message: string,
  status = 400,
  field?: string,
): NextResponse<ApiResponse<null>> {
  return sendError([{ field, message }], status);
}

import type { NextRequest, NextResponse } from "next/server";
import { sendSingleError, sendSuccess } from "@/lib/response";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/bmp",
];

export async function POST(request: NextRequest): Promise<NextResponse> {
  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return sendSingleError("Invalid form data", 400);
  }

  const image = formData.get("image");
  if (!image || !(image instanceof File)) {
    return sendSingleError("Image file is required", 400, "image");
  }

  if (!ALLOWED_CONTENT_TYPES.includes(image.type)) {
    return sendSingleError(
      `Unsupported image type: ${image.type}. Allowed: JPEG, PNG, WebP, BMP`,
      415,
    );
  }

  const backendForm = new FormData();
  backendForm.append("image", image);

  const response = await fetch(`${BACKEND_URL}/predict`, {
    method: "POST",
    body: backendForm,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    return sendSingleError(
      (errorBody as { detail?: string })?.detail ?? "Inference failed",
      response.status,
    );
  }

  const result = await response.json();
  return sendSuccess(result);
}

"use client";

import Link from "next/link";
import { useState } from "react";

interface Detection {
  weight_kg: number;
  view: string;
  confidence: number;
  class_name: string;
}

interface InferenceResult {
  weight_kg: number;
  view: string;
  confidence: number;
  class_name: string;
  detection_count: number;
  all_detections: Detection[];
}

export default function WeightPage() {
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<InferenceResult | null>(null);
  const [activeSrp, setActiveSrp] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"estimate" | "price">("estimate");

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setResult(null);
    setError("");
  }

  async function handleEstimate() {
    if (!image) return;
    setError("");
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("image", image);

      const res = await fetch("/api/predict", {
        method: "POST",
        body: formData,
      });

      const body = await res.json();

      if (!res.ok) {
        setError(body.errors?.[0]?.message ?? "Estimation failed");
        return;
      }

      setResult(body.data);

      const srpRes = await fetch("/api/srp/active");
      const srpBody = await srpRes.json();
      if (srpRes.ok && srpBody.data) {
        setActiveSrp(srpBody.data.price);
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 bg-cream">
      <header className="bg-dark text-white px-6 py-4 flex items-center gap-4">
        <Link href="/" className="text-white/80 hover:text-white">
          Home
        </Link>
        <h1 className="text-xl font-bold">Weight Estimation</h1>
      </header>

      <div className="flex border-b border-muted">
        <button
          type="button"
          className={`flex-1 py-3 text-center font-medium ${tab === "estimate" ? "bg-primary text-white" : "bg-muted text-white"}`}
          onClick={() => setTab("estimate")}
        >
          Estimate Weight
        </button>
        <button
          type="button"
          className={`flex-1 py-3 text-center font-medium ${tab === "price" ? "bg-primary text-white" : "bg-muted text-white"}`}
          onClick={() => setTab("price")}
        >
          Total Price
        </button>
      </div>

      {tab === "estimate" && (
        <div className="flex-1 flex flex-col items-center gap-6 p-6">
          <div className="w-full max-w-md flex flex-col gap-4">
            <label
              htmlFor="image-upload"
              className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-input-border rounded-lg bg-white cursor-pointer hover:border-primary transition-colors"
            >
              {preview ? (
                // biome-ignore lint/performance/noImgElement: user-uploaded File blob, next/image cannot optimize
                <img
                  src={preview}
                  alt="Preview"
                  className="h-full object-contain rounded-lg"
                />
              ) : (
                <span className="text-gray-400">Tap to select an image</span>
              )}
            </label>
            <input
              id="image-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/bmp"
              onChange={handleImageChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleEstimate}
              disabled={!image || loading}
              className="h-12 rounded-lg bg-primary text-white font-bold text-base hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Estimating..." : "Estimate Weight"}
            </button>

            {error && (
              <p className="text-primary text-sm text-center">{error}</p>
            )}

            {result && (
              <div className="bg-white rounded-lg shadow-md p-6 text-center">
                {result.detection_count > 0 ? (
                  <>
                    <p className="text-3xl font-bold text-dark">
                      {result.weight_kg} kg
                    </p>
                    <p className="text-gray-500 text-sm mt-1">
                      {result.view} view &middot;{" "}
                      {(result.confidence * 100).toFixed(1)}% confidence
                    </p>
                    {result.all_detections.length > 1 && (
                      <p className="text-gray-400 text-xs mt-2">
                        {result.all_detections.length} pigs detected
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-500">No pigs detected in the image</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "price" && (
        <div className="flex-1 flex flex-col items-center gap-4 p-6">
          <div className="w-full max-w-md bg-white rounded-lg shadow-md p-6 text-center">
            {result && activeSrp ? (
              <>
                <p className="text-gray-500 text-sm">Estimated Weight</p>
                <p className="text-3xl font-bold text-dark">
                  {result.weight_kg} kg
                </p>
                <p className="text-gray-500 text-sm mt-4">Current SRP per kg</p>
                <p className="text-2xl font-bold text-dark">
                  PHP {activeSrp.toLocaleString()}
                </p>
                <p className="text-gray-500 text-sm mt-4">
                  Total Estimated Price
                </p>
                <p className="text-3xl font-bold text-primary">
                  PHP {(result.weight_kg * activeSrp).toLocaleString()}
                </p>
              </>
            ) : (
              <div className="text-gray-500">
                <p className="mb-2">
                  Estimate a weight first, then check the price here.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("estimate")}
                  className="text-primary font-medium hover:underline"
                >
                  Go to Estimate
                </button>
              </div>
            )}
          </div>

          <Link
            href="/price-history"
            className="text-primary font-medium hover:underline mt-4"
          >
            See Price History
          </Link>
        </div>
      )}
    </div>
  );
}

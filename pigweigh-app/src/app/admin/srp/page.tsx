"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface SrpRecord {
  id: string;
  price: number;
  reference: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  createdBy: { id: string; name: string };
}

export default function SrpManagementPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"history" | "create">("history");
  const [records, setRecords] = useState<SrpRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [price, setPrice] = useState("");
  const [reference, setReference] = useState("");
  const [startDate, setStartDate] = useState("");
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/srp?page=${page}&limit=20`);
    const body = await res.json();
    if (body.data) {
      setRecords(body.data.items);
      setTotalPages(body.data.pagination.totalPages);
    }
    setLoading(false);
  }, [page]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError("");
    setCreateSuccess("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/srp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          price: Number.parseFloat(price),
          reference,
          startDate: new Date(startDate).toISOString(),
        }),
      });

      const body = await res.json();

      if (!res.ok) {
        setCreateError(body.errors?.[0]?.message ?? "Failed to create");
        return;
      }

      setCreateSuccess("SRP record created successfully");
      setPrice("");
      setReference("");
      setStartDate("");
      setPage(1);
      setTab("history");
      await loadRecords();
    } catch {
      setCreateError("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="flex flex-col min-h-full bg-cream">
      <header className="bg-dark text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-white/80 hover:text-white">
            Home
          </Link>
          <h1 className="text-xl font-bold">SRP Management</h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="text-white/80 hover:text-white text-sm"
        >
          Logout
        </button>
      </header>

      <div className="flex border-b border-muted">
        <button
          type="button"
          className={`flex-1 py-3 text-center font-medium ${tab === "history" ? "bg-primary text-white" : "bg-muted text-white"}`}
          onClick={() => setTab("history")}
        >
          Record History
        </button>
        <button
          type="button"
          className={`flex-1 py-3 text-center font-medium ${tab === "create" ? "bg-primary text-white" : "bg-muted text-white"}`}
          onClick={() => setTab("create")}
        >
          Manage Records
        </button>
      </div>

      {tab === "history" && (
        <div className="flex-1 p-4 overflow-auto">
          <div className="w-full max-w-4xl mx-auto bg-white rounded-lg shadow-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="px-4 py-3 text-left">Price (PHP)</th>
                    <th className="px-4 py-3 text-left">Reference</th>
                    <th className="px-4 py-3 text-left">Start Date</th>
                    <th className="px-4 py-3 text-left">End Date</th>
                    <th className="px-4 py-3 text-left">Created By</th>
                    <th className="px-4 py-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-gray-400"
                      >
                        Loading...
                      </td>
                    </tr>
                  ) : records.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-gray-400"
                      >
                        No records found
                      </td>
                    </tr>
                  ) : (
                    records.map((r) => (
                      <tr key={r.id} className="border-b border-gray-100">
                        <td className="px-4 py-3 font-medium">
                          {r.price.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {r.reference}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {new Date(r.startDate).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {r.endDate
                            ? new Date(r.endDate).toLocaleDateString()
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {r.createdBy.name}
                        </td>
                        <td className="px-4 py-3">
                          {r.isActive ? (
                            <span className="text-green-600 font-medium">
                              Active
                            </span>
                          ) : (
                            <span className="text-gray-400">Closed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex justify-center gap-2 p-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1 rounded border border-input-border disabled:opacity-30"
                >
                  Prev
                </button>
                <span className="px-3 py-1 text-sm text-gray-500">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 rounded border border-input-border disabled:opacity-30"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "create" && (
        <div className="flex-1 flex items-start justify-center p-4 pt-8">
          <div className="w-full max-w-sm bg-white rounded-lg shadow-md p-8">
            <h2 className="text-xl font-bold text-dark mb-6">
              Create SRP Record
            </h2>

            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="price"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Price (PHP per kg)
                </label>
                <input
                  id="price"
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-input-border bg-white focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="reference"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Reference / Source
                </label>
                <input
                  id="reference"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-input-border bg-white focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="startDate"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Effective Start Date
                </label>
                <input
                  id="startDate"
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-input-border bg-white focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              {createError && (
                <p className="text-primary text-sm">{createError}</p>
              )}
              {createSuccess && (
                <p className="text-green-600 text-sm">{createSuccess}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="h-12 rounded-lg bg-primary text-white font-bold text-base hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create SRP Record"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

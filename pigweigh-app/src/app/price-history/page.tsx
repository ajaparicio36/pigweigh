"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface SrpRecord {
  id: string;
  price: number;
  reference: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
}

export default function PriceHistoryPage() {
  const [records, setRecords] = useState<SrpRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await fetch(`/api/srp?page=${page}&limit=50`);
      const body = await res.json();
      if (body.data) {
        setRecords(body.data.items);
        setTotalPages(body.data.pagination.totalPages);
      }
      setLoading(false);
    }
    load();
  }, [page]);

  return (
    <div className="flex flex-col flex-1 bg-cream">
      <header className="bg-dark text-white px-6 py-4 flex items-center gap-4">
        <Link href="/" className="text-white/80 hover:text-white">
          Home
        </Link>
        <h1 className="text-xl font-bold">Price History</h1>
      </header>

      <div className="flex-1 p-4 overflow-auto">
        <div className="w-full max-w-3xl mx-auto bg-white rounded-lg shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-primary text-white">
                  <th className="px-4 py-3 text-left">Price (PHP)</th>
                  <th className="px-4 py-3 text-left">Reference</th>
                  <th className="px-4 py-3 text-left">Start Date</th>
                  <th className="px-4 py-3 text-left">End Date</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-gray-400"
                    >
                      Loading...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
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
                      <td className="px-4 py-3 text-gray-600">{r.reference}</td>
                      <td className="px-4 py-3 text-gray-600">
                        {new Date(r.startDate).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {r.endDate
                          ? new Date(r.endDate).toLocaleDateString()
                          : "—"}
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
    </div>
  );
}

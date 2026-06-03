import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-cream gap-10 px-4">
      <h1 className="text-4xl font-bold text-dark">PigWeigh</h1>
      <p className="text-lg text-gray-700">Estimate pig weight from images</p>

      <div className="flex flex-col sm:flex-row gap-6">
        <Link
          href="/weight"
          className="flex items-center justify-center h-14 px-12 rounded-lg bg-primary text-white font-bold text-lg hover:opacity-90 transition-opacity"
        >
          User
        </Link>
        <Link
          href="/login"
          className="flex items-center justify-center h-14 px-12 rounded-lg border-2 border-primary text-primary font-bold text-lg hover:bg-primary/5 transition-colors"
        >
          Admin
        </Link>
      </div>
    </div>
  );
}

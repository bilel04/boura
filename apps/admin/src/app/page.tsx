import Link from "next/link";

export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#2d5f3f] to-[#1d4f2f]">
      <div className="text-center text-white">
        <h1 className="text-3xl sm:text-5xl font-heading font-bold mb-4">
          Boura Admin
        </h1>
        <p className="text-base sm:text-xl mb-8">Gestion fleuriste</p>
        <Link
          href="/dashboard"
          className="inline-block px-8 py-3 bg-white text-[#2d5f3f] rounded-lg font-semibold hover:bg-gray-100 transition"
        >
          Accéder au Dashboard
        </Link>
      </div>
    </div>
  );
}
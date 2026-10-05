import type { Metadata } from "next";
import { DataExportDownload } from "./data-export-download";

export const metadata: Metadata = {
  title: "Télécharger mes données | Boura",
  robots: { index: false, follow: false },
};

export default function DataExportPage() {
  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      {/* Hero */}
      <div
        className="pt-36 pb-16 px-6 text-center"
        style={{ background: "linear-gradient(135deg, #277475, #1d4f2f)" }}
      >
        <h1
          className="text-4xl md:text-5xl font-bold text-white"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          Télécharger mes données
        </h1>
      </div>

      <div className="max-w-xl mx-auto px-6 py-12">
        <div className="bg-white rounded-xl shadow-md p-8">
          <DataExportDownload />
        </div>
      </div>
    </div>
  );
}

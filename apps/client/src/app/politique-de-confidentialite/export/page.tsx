import type { Metadata } from "next";
import { DataExportDownload } from "./data-export-download";

export const metadata: Metadata = {
  title: "Télécharger mes données",
  alternates: { canonical: "/politique-de-confidentialite/export" },
  robots: { index: false, follow: false },
};

export default function DataExportPage() {
  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      {/* Hero */}
      <div
        className="px-page py-14 text-center bg-brand-gradient"
      >
        <h1
          className="text-4xl md:text-5xl font-bold text-white font-heading"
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

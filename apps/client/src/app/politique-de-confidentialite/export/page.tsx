import type { Metadata } from "next";
import { PageBanner } from "@/components/ui/page-header";
import { DataExportDownload } from "./data-export-download";

export const metadata: Metadata = {
  title: "Télécharger mes données",
  alternates: { canonical: "/politique-de-confidentialite/export" },
  robots: { index: false, follow: false },
};

export default function DataExportPage() {
  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      <PageBanner title="Mes données" lead="Télécharger une copie de vos commandes" />

      <div className="max-w-xl mx-auto px-6 py-12">
        <div className="bg-white rounded-xl shadow-md p-8">
          <DataExportDownload />
        </div>
      </div>
    </div>
  );
}

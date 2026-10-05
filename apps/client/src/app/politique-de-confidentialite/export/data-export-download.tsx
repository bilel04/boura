"use client";

import { AlertCircle, CheckCircle, Download, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";

export function DataExportDownload() {
  const [token, setToken] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Le jeton arrive dans le fragment (#token=…) : lu côté client uniquement,
  // puis retiré de la barre d'adresse.
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    setToken(value);
    setMounted(true);
    if (value) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const handleDownload = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiClient.post("/gdpr/export", { token });

      const blob = new Blob([JSON.stringify(response.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mes-donnees-boura.json";
      a.click();
      URL.revokeObjectURL(url);

      setSuccess(true);
    } catch {
      setError(
        "Ce lien est invalide ou a expiré. Veuillez refaire une demande d'export.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  const newRequestLink = (
    <Link
      href="/politique-de-confidentialite#export"
      className="text-[#277475] hover:underline font-medium text-sm"
    >
      Faire une nouvelle demande
    </Link>
  );

  if (!token) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" />
          <span>
            Lien de téléchargement manquant. Utilisez le lien reçu par e-mail.
          </span>
        </div>
        {newRequestLink}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-gray-700 leading-relaxed">
        Votre export est prêt. Il contient l&rsquo;ensemble des commandes
        associées à votre adresse e-mail, au format JSON.
      </p>

      {success && (
        <div className="flex items-start gap-3 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
          <CheckCircle className="w-5 h-5 mt-0.5 shrink-0 text-green-600" />
          <span>
            Export téléchargé avec succès. Vérifiez vos téléchargements.
          </span>
        </div>
      )}

      {error && (
        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
          {newRequestLink}
        </div>
      )}

      <button
        onClick={handleDownload}
        disabled={loading}
        className="flex items-center gap-2 bg-gradient-to-r from-[#277475] to-[#1d4f2f] text-white px-6 py-3 rounded-lg font-semibold hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Export en cours…
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            Télécharger mes données
          </>
        )}
      </button>
    </div>
  );
}

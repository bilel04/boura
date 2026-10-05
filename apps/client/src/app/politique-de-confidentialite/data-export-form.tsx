"use client";

import { AlertCircle, CheckCircle, Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { apiClient } from "@/lib/api/client";

export function DataExportForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      await apiClient.post("/gdpr/export/request", { email: email.trim() });
      setSuccess(true);
      setEmail("");
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Une erreur est survenue. Veuillez réessayer.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleRequest} className="space-y-4">
      <div>
        <label
          htmlFor="export-email"
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          Votre adresse e-mail
        </label>
        <input
          id="export-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="votre@email.com"
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#277475] focus:border-transparent transition-all duration-300"
        />
      </div>

      {success && (
        <div className="flex items-start gap-3 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
          <CheckCircle className="w-5 h-5 mt-0.5 shrink-0 text-green-600" />
          <span>
            Si des commandes sont associées à cette adresse, un e-mail contenant
            un lien de téléchargement (valable 30 minutes) vient de vous être
            envoyé.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !email}
        className="flex items-center gap-2 bg-gradient-to-r from-[#277475] to-[#1d4f2f] text-white px-6 py-3 rounded-lg font-semibold hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Envoi en cours…
          </>
        ) : (
          <>
            <Mail className="w-4 h-4" />
            Recevoir le lien de téléchargement
          </>
        )}
      </button>
    </form>
  );
}

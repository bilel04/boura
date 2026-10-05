"use client";

import { Clock, Mail, MapPin, Phone, Send, Sparkles, CheckCircle, AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { sendContactMessage } from "@/lib/api/contact-service";
import { ApiError } from "@/lib/api/client";

const EMPTY_FORM = { name: "", email: "", phone: "", subject: "", message: "" };

export default function ContactPage() {
  const [isVisible, setIsVisible] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsVisible(true);

    // Arriving from a bouquet page: the subject is already known.
    const bouquet = new URLSearchParams(window.location.search).get("bouquet");
    if (bouquet) {
      setFormData((prev) => ({ ...prev, subject: `Commande : ${bouquet}` }));
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await sendContactMessage({
        name: formData.name,
        email: formData.email,
        phone: formData.phone || undefined,
        subject: formData.subject,
        message: formData.message,
      });
      setSuccess(true);
      setFormData(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue. Veuillez réessayer.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white mt-48 ">
      <div className="container mx-auto px-4 py-8 mt-32">
        {/* Header */}
        <div
          className={`mb-12 text-center transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
          }`}
        >
          <div className="inline-flex items-center gap-2 mb-4">
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
            <h1
              className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-[#277475] to-[#1d4f2f] bg-clip-text text-transparent"
              style={{ fontFamily: "Playfair Display, serif" }}
            >
              Contactez-nous
            </h1>
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
          </div>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Une question, une demande spéciale ou besoin d'aide ? Notre équipe
            est à votre écoute pour vous conseiller.
          </p>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          {/* Informations de Contact */}
          <div
            className={`space-y-6 transition-all duration-700 delay-100 ${
              isVisible
                ? "opacity-100 translate-x-0"
                : "opacity-0 -translate-x-8"
            }`}
          >
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              Nos Coordonnées
            </h2>

            {/* Cards Info */}
            <div className="space-y-4">
              {/* Téléphone */}
              <div className="group bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 animate-fade-in-scale">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gradient-to-br from-[#277475] to-[#1d4f2f] rounded-lg group-hover:scale-110 transition-transform duration-300">
                    <Phone className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">
                      Téléphone
                    </h3>
                    <a
                      href="tel:+21627273760"
                      className="text-[#277475] hover:text-[#d4af37] transition-colors"
                    >
                      +216 27 273 760
                    </a>
                    <p className="text-sm text-gray-500 mt-1">
                      Lundi-Samedi: 9h-18h
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Dimanche: 10h-18h
                    </p>
                  </div>
                </div>
              </div>

              {/* Email */}
              <div
                className="group bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 animate-fade-in-scale"
                style={{ animationDelay: "100ms" }}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gradient-to-br from-[#277475] to-[#1d4f2f] rounded-lg group-hover:scale-110 transition-transform duration-300">
                    <Mail className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">Email</h3>
                    <a
                      href="mailto:contact@boura.tn"
                      className="text-[#277475] hover:text-[#d4af37] transition-colors"
                    >
                      contact@boura.tn
                    </a>
                    <p className="text-sm text-gray-500 mt-1">
                      Réponse sous 24h
                    </p>
                  </div>
                </div>
              </div>

              {/* Adresse */}
              <div
                className="group bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 animate-fade-in-scale"
                style={{ animationDelay: "200ms" }}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gradient-to-br from-[#277475] to-[#1d4f2f] rounded-lg group-hover:scale-110 transition-transform duration-300">
                    <MapPin className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">
                      Adresse
                    </h3>
                    <p className="text-gray-700">
                      Midoun Center, Midoun
                      <br />
                      Djerba, Tunisie
                    </p>
                  </div>
                </div>
              </div>

              {/* Horaires */}
              <div
                className="group bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 animate-fade-in-scale"
                style={{ animationDelay: "300ms" }}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gradient-to-br from-[#277475] to-[#1d4f2f] rounded-lg group-hover:scale-110 transition-transform duration-300">
                    <Clock className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">
                      Horaires
                    </h3>
                    <p className="text-gray-700">
                      Lundi - Samedi: 9h - 18h
                      <br />
                      Dimanche: 10h - 18h
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Formulaire de Contact */}
          <div
            className={`transition-all duration-700 delay-200 ${
              isVisible
                ? "opacity-100 translate-x-0"
                : "opacity-0 translate-x-8"
            }`}
          >
            <div className="bg-white rounded-xl p-8 shadow-lg">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">
                Envoyez-nous un message
              </h2>

              {success && (
                <div className="mb-6 flex items-start gap-3 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
                  <CheckCircle className="w-5 h-5 mt-0.5 shrink-0 text-green-600" />
                  <div>
                    <p className="font-semibold">Message envoyé !</p>
                    <p className="mt-0.5 text-green-700">Nous vous répondrons dans les 24h.</p>
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-6 flex items-start gap-3 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
                  <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Nom */}
                <div className="group">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nom complet *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                             transition-all duration-300 group-hover:border-gray-400"
                    placeholder="Votre nom"
                  />
                </div>

                {/* Email */}
                <div className="group">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                             transition-all duration-300 group-hover:border-gray-400"
                    placeholder="votre@email.com"
                  />
                </div>

                {/* Téléphone */}
                <div className="group">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Téléphone
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                             transition-all duration-300 group-hover:border-gray-400"
                    placeholder="+216 12 345 678"
                  />
                </div>

                {/* Sujet */}
                <div className="group">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sujet *
                  </label>
                  <input
                    type="text"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                             transition-all duration-300 group-hover:border-gray-400"
                    placeholder="Objet de votre message"
                  />
                </div>

                {/* Message */}
                <div className="group">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Message *
                  </label>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows={5}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                             transition-all duration-300 group-hover:border-gray-400 resize-none"
                    placeholder="Votre message..."
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-gradient-to-r from-[#277475] to-[#1d4f2f] text-white 
                           px-6 py-4 rounded-lg font-semibold 
                           hover:shadow-xl transition-all duration-300 
                           hover:-translate-y-1 active:translate-y-0
                           disabled:opacity-50 disabled:cursor-not-allowed
                           flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Envoyer le message
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Google Maps */}
        <div
          className={`transition-all duration-700 delay-300 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center animate-fade-in-scale">
            Notre Emplacement
          </h2>
          <div
            className="bg-white rounded-2xl shadow-xl overflow-hidden animate-fade-in-scale"
            style={{ animationDelay: "400ms" }}
          >
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3315.1623464899567!2d10.991474999999998!3d33.8081233!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x13aa978c03cc8fc5%3A0x9f949008e9be54d7!2sBoura%20by%20cha!5e0!3m2!1sfr!2stn!4v1775510412170!5m2!1sfr!2stn"
              width="600"
              height="450"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

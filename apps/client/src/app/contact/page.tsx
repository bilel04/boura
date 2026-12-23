"use client";

import { AlertCircle, CheckCircle, Clock, Instagram, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { sendContactMessage } from "@/lib/api/contact-service";
import { ApiError } from "@/lib/api/client";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { MapEmbed } from "@/components/contact/map-embed";

const EMPTY_FORM = { name: "", email: "", phone: "", subject: "", message: "" };

export default function ContactPage() {
  const shop = useShopInfo();
  const details = [
    { icon: MapPin, title: "Adresse", text: shop.address },
    { icon: Clock, title: "Horaires", text: shop.hours },
  ];
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Le message n'est pas parti : on propose de joindre la boutique autrement
  const [undelivered, setUndelivered] = useState(false);

  useEffect(() => {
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
    setUndelivered(false);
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
      // Une saisie refusée se corrige ; une panne non
      if (err instanceof ApiError && err.statusCode >= 400 && err.statusCode < 500) {
        setError(err.message);
      } else {
        setError("Votre message n'a pas pu être envoyé.");
        setUndelivered(true);
      }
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
    <PageShell>
      <Container className="py-8">
        <PageHeader title="Contactez-nous">
          Une question, une demande spéciale ou besoin d&apos;aide ? Nous vous
          répondons volontiers, par téléphone comme par écrit.
        </PageHeader>

        <div className="mb-12 grid grid-cols-1 items-start gap-8 lg:grid-cols-[2fr_3fr]">
          <div className="animate-fade-in-up space-y-6 motion-reduce:animate-none">
            <section className="rounded-2xl bg-surface p-6 shadow-md">
              <h2 className="font-heading text-2xl font-semibold text-brand-dark">
                Commander en direct
              </h2>
              <p className="mt-2 text-muted-foreground">
                Le plus rapide pour une commande ou une livraison le jour même.
              </p>
              <div className="mt-5 flex flex-col gap-3">
                <Button asChild>
                  <a href={phoneHref(shop.phone)}>
                    <Phone />
                    Appeler le {shop.phone}
                  </a>
                </Button>
                <Button asChild variant="secondary">
                  <a
                    href={whatsappHref("Bonjour, je souhaite commander un bouquet.", shop.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle />
                    WhatsApp
                  </a>
                </Button>
                <Button asChild variant="secondary">
                  <a href={shop.instagram} target="_blank" rel="noopener noreferrer">
                    <Instagram />
                    Instagram
                  </a>
                </Button>
              </div>
            </section>

            <section className="rounded-2xl bg-surface p-6 shadow-md">
              <h2 className="font-heading text-2xl font-semibold text-brand-dark">
                Nos coordonnées
              </h2>
              <ul className="mt-5 space-y-5">
                {details.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex items-start gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-soft text-brand-dark">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold text-foreground">{title}</h3>
                      <p className="whitespace-pre-line text-muted-foreground">{text}</p>
                    </div>
                  </li>
                ))}
                <li className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-soft text-brand-dark">
                    <Mail aria-hidden className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-foreground">Email</h3>
                    <a href={`mailto:${shop.email}`} className="text-brand-dark hover:text-brand">
                      {shop.email}
                    </a>
                  </div>
                </li>
              </ul>
            </section>
          </div>

          <section
            className="animate-fade-in-up rounded-2xl bg-surface p-6 shadow-md motion-reduce:animate-none md:p-8"
            style={{ animationDelay: "100ms", animationFillMode: "backwards" }}
          >
            <h2 className="font-heading text-2xl font-semibold text-brand-dark">
              Envoyez-nous un message
            </h2>
            <p className="mt-2 mb-6 text-muted-foreground">
              Nous vous répondons sous 24 h.
            </p>

            {success && (
              <div
                role="status"
                className="mb-6 flex animate-fade-in-scale items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
              >
                <CheckCircle className="mt-0.5 size-5 shrink-0 text-green-600" />
                <div>
                  <p className="font-semibold">Message envoyé !</p>
                  <p className="mt-0.5 text-green-700">Nous vous répondrons dans les 24h.</p>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-6 flex animate-fade-in-scale items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-600" />
                <span>
                  {error}
                  {undelivered && (
                    <>
                      {" "}
                      <a href={phoneHref(shop.phone)} className="font-semibold underline">
                        Appelez le {shop.phone}
                      </a>{" "}
                      ou{" "}
                      <a
                        href={whatsappHref(`Bonjour, ${formData.subject}`, shop.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold underline"
                      >
                        écrivez-nous sur WhatsApp
                      </a>
                      .
                    </>
                  )}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <Field label="Nom complet" htmlFor="contact-name" required>
                <Input
                  id="contact-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="Votre nom"
                />
              </Field>

              <Field label="Email" htmlFor="contact-email" required>
                <Input
                  id="contact-email"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  placeholder="votre@email.com"
                />
              </Field>

              <Field label="Téléphone" htmlFor="contact-phone">
                <Input
                  id="contact-phone"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+216 12 345 678"
                />
              </Field>

              <Field label="Sujet" htmlFor="contact-subject" required>
                <Input
                  id="contact-subject"
                  type="text"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  required
                  placeholder="Objet de votre message"
                />
              </Field>

              <Field label="Message" htmlFor="contact-message" required>
                <Textarea
                  id="contact-message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  required
                  rows={5}
                  placeholder="Votre message..."
                />
              </Field>

              <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
                {isSubmitting ? (
                  <>
                    <span className="size-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Envoi en cours...
                  </>
                ) : (
                  <>
                    <Send />
                    Envoyer le message
                  </>
                )}
              </Button>
            </form>
          </section>
        </div>

        <section
          className="animate-fade-in-up motion-reduce:animate-none"
          style={{ animationDelay: "200ms", animationFillMode: "backwards" }}
        >
          <h2 className="mb-6 text-center font-heading text-3xl font-semibold text-brand-dark">
            Notre emplacement
          </h2>
          <div className="overflow-hidden rounded-2xl shadow-md">
            <MapEmbed address={shop.address} />
          </div>
        </section>
      </Container>
    </PageShell>
  );
}

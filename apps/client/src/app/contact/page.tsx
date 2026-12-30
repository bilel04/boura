"use client";

import { AlertCircle, CheckCircle, Clock, Copy, Instagram, Mail, MapPin, MessageCircle, Phone, Send, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { sendContactMessage } from "@/lib/api/contact-service";
import { ApiError } from "@/lib/api/client";
import { useBouquetBySlug } from "@/hooks/use-bouquets";
import { useShopInfo } from "@/hooks/use-shop-info";
import { getBouquetPrice } from "@/lib/api/transform-utils";
import { ORDERING_ENABLED } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import { availabilityOf, bouquetMessage, fallbackMessage, ORDER_MESSAGE } from "@/lib/whatsapp-message";
import { phoneHref, whatsappHref } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { MapEmbed } from "@/components/contact/map-embed";

const EMPTY_FORM = { name: "", email: "", phone: "", subject: "", message: "" };

type Errors = Partial<Record<keyof typeof EMPTY_FORM, string>>;

/** En vitrine, la saisie est vérifiée dans la page, message sous le champ. */
function validate(form: typeof EMPTY_FORM): Errors {
  const errors: Errors = {};
  if (!form.name.trim()) errors.name = "Écrivez votre nom.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Vérifiez l’adresse, par exemple nom@domaine.com.";
  }
  if (!form.subject.trim()) errors.subject = "Indiquez le sujet.";
  if (!form.message.trim()) errors.message = "Écrivez votre message.";
  return errors;
}

const subjectFor = (name: string) => `Demande pour « ${name} »`;

export default function ContactPage() {
  const shop = useShopInfo();
  const details = [
    { icon: MapPin, title: "Adresse", text: shop.address },
    { icon: Clock, title: ORDERING_ENABLED ? "Horaires" : "Horaires habituels", text: shop.hours },
  ];
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Le message n'est pas parti : on propose de joindre la boutique autrement
  const [undelivered, setUndelivered] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [copied, setCopied] = useState(false);
  // Une seule demande à la fois, même sur un double appui
  const sending = useRef(false);
  const successTitle = useRef<HTMLParagraphElement>(null);

  // Le bouquet venu de la fiche ; inconnu ou en panne, la page reste générale
  const [slug, setSlug] = useState("");
  const { data: bouquet } = useBouquetBySlug(ORDERING_ENABLED ? "" : slug, { retry: false });
  const price = bouquet ? getBouquetPrice(bouquet) : 0;
  const whatsappText = bouquet
    ? bouquetMessage(
        { name: bouquet.name, slug: bouquet.slug ?? bouquet.id, price },
        availabilityOf({ status: bouquet.status, price, deliverableToday: bouquet.deliverableToday === true }),
      )
    : ORDER_MESSAGE;

  useEffect(() => {
    // Arriving from a bouquet page: the subject is already known.
    const wanted = new URLSearchParams(window.location.search).get("bouquet");
    if (!wanted) return;
    if (ORDERING_ENABLED) setFormData((prev) => ({ ...prev, subject: `Commande : ${wanted}` }));
    else setSlug(wanted);
  }, []);

  // Le sujet suit le bouquet, sans écraser un sujet déjà saisi
  const [subjectFilledFor, setSubjectFilledFor] = useState("");
  if (bouquet && bouquet.id !== subjectFilledFor) {
    setSubjectFilledFor(bouquet.id);
    setFormData((prev) => (prev.subject ? prev : { ...prev, subject: subjectFor(bouquet.name) }));
  }

  const removeBouquet = () => {
    if (!bouquet) return;
    setFormData((prev) => (prev.subject === subjectFor(bouquet.name) ? { ...prev, subject: "" } : prev));
    setSlug("");
    setSubjectFilledFor("");
  };

  useEffect(() => {
    if (success && !ORDERING_ENABLED) successTitle.current?.focus();
  }, [success]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending.current) return;

    if (!ORDERING_ENABLED) {
      const errors = validate(formData);
      setFieldErrors(errors);
      const firstInvalid = Object.keys(errors)[0];
      if (firstInvalid) {
        e.currentTarget.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
        return;
      }
    }

    sending.current = true;
    setIsSubmitting(true);
    setError(null);
    setUndelivered(false);
    setSuccess(false);
    setCopied(false);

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
        setError(ORDERING_ENABLED ? "Votre message n'a pas pu être envoyé." : "Votre message n’est pas parti.");
        setUndelivered(true);
      }
    } finally {
      sending.current = false;
      setIsSubmitting(false);
    }
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText([formData.subject, formData.message].join("\n"));
      setCopied(true);
    } catch {
      // Presse-papiers refusé : le texte est sélectionné, prêt à copier
      document.querySelector<HTMLTextAreaElement>("#contact-message")?.select();
    }
  };

  /** Ce qu'un champ annonce quand sa saisie est refusée. */
  const invalid = (name: keyof typeof EMPTY_FORM) =>
    fieldErrors[name]
      ? { "aria-invalid": true, "aria-describedby": `contact-${name}-error` }
      : undefined;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <PageShell>
      <Container className="py-8">
        <PageHeader title="Contactez-nous">
          {ORDERING_ENABLED
            ? "Une question, une demande spéciale ou besoin d'aide ? "
            : "Une question, une demande spéciale ? "}
          Nous vous répondons volontiers, par téléphone comme par écrit.
        </PageHeader>

        <div className="mb-12 grid grid-cols-1 items-start gap-8 lg:grid-cols-[2fr_3fr]">
          <div className="animate-fade-in-up space-y-6 motion-reduce:animate-none">
            {ORDERING_ENABLED ? (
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
            ) : (
              <section className="rounded-2xl bg-surface p-6 shadow-md">
                <h2 className="font-heading text-2xl font-semibold text-brand-dark">Le plus rapide</h2>
                <p className="mt-2 text-muted-foreground">Le plus rapide pour une commande.</p>
                {bouquet && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl bg-soft p-3">
                    {bouquet.images?.main && (
                      <Image
                        src={bouquet.images.main}
                        alt=""
                        width={72}
                        height={88}
                        className="h-22 w-18 shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <p className="min-w-0 flex-1">
                      <span className="block text-sm text-muted-foreground">Votre bouquet</span>
                      <span className="block font-semibold">{bouquet.name}</span>
                      {price > 0 && <span className="block">{formatPrice(price)}</span>}
                    </p>
                    <button
                      type="button"
                      onClick={removeBouquet}
                      aria-label="Ne plus joindre ce bouquet"
                      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-brand-dark hover:bg-surface"
                    >
                      <X aria-hidden className="size-5" />
                    </button>
                  </div>
                )}
                <div className="mt-5 flex flex-col gap-3">
                  <Button asChild>
                    <a href={whatsappHref(whatsappText, shop.phone)} target="_blank" rel="noopener noreferrer">
                      <MessageCircle />
                      {bouquet ? "Demander sur WhatsApp" : "Écrire sur WhatsApp"}
                    </a>
                  </Button>
                  <Button asChild variant="secondary">
                    <a href={phoneHref(shop.phone)}>
                      <Phone />
                      Appeler le {shop.phone}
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
            )}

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

            {ORDERING_ENABLED && (
              <>
                {success && (
                  <div
                    role="status"
                    className="mb-6 flex animate-fade-in-scale items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                  >
                    <CheckCircle className="mt-0.5 size-5 shrink-0 text-green-600" />
                    <div>
                      <p className="font-semibold">Message reçu !</p>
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
              </>
            )}

            {!ORDERING_ENABLED && success && (
              <div role="status" className="mb-6 rounded-xl bg-soft p-5">
                <p ref={successTitle} tabIndex={-1} className="flex items-center gap-2 font-semibold text-brand-dark">
                  <CheckCircle aria-hidden className="size-5" />
                  Message envoyé
                </p>
                <p className="mt-1 text-muted-foreground">
                  Merci. Nous vous répondrons dans les 24h, par e-mail ou par téléphone. Rien n’est réservé tant que la
                  boutique n’a pas confirmé.
                </p>
              </div>
            )}

            {!ORDERING_ENABLED && error && (
              <div role="alert" className="mb-6 flex flex-col gap-2 rounded-xl bg-rose/10 p-4">
                <p className="flex items-start gap-3 font-semibold text-rose">
                  <AlertCircle aria-hidden className="mt-0.5 size-5 shrink-0" />
                  {error}
                </p>
                {undelivered && (
                  <>
                    <p>Votre texte est conservé. Réessayez, ou choisissez un autre moyen.</p>
                    <Button type="button" variant="secondary" onClick={copyMessage}>
                      <Copy aria-hidden />
                      {copied ? "Message copié" : "Copier mon message"}
                    </Button>
                    <Button asChild variant="secondary">
                      <a
                        href={whatsappHref(fallbackMessage(formData.subject, formData.message), shop.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle aria-hidden />
                        Continuer sur WhatsApp
                      </a>
                    </Button>
                    <Button asChild variant="secondary">
                      <a href={phoneHref(shop.phone)}>
                        <Phone aria-hidden />
                        Appeler la boutique
                      </a>
                    </Button>
                    <p className="text-sm">
                      WhatsApp reprend votre sujet et votre message, sans votre e-mail ni votre téléphone.
                    </p>
                  </>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate={!ORDERING_ENABLED} className="space-y-5">
              <Field label="Nom complet" htmlFor="contact-name" error={fieldErrors.name} required>
                <Input
                  id="contact-name"
                  {...invalid("name")}
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="Votre nom"
                />
              </Field>

              <Field label="Email" htmlFor="contact-email" error={fieldErrors.email} required>
                <Input
                  id="contact-email"
                  {...invalid("email")}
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

              <Field label="Sujet" htmlFor="contact-subject" error={fieldErrors.subject} required>
                <Input
                  id="contact-subject"
                  {...invalid("subject")}
                  type="text"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  required
                  placeholder="Objet de votre message"
                />
              </Field>

              <Field label="Message" htmlFor="contact-message" error={fieldErrors.message} required>
                <Textarea
                  id="contact-message"
                  {...invalid("message")}
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  required
                  rows={5}
                  placeholder="Votre message..."
                />
              </Field>

              <Button type="submit" size="lg" disabled={isSubmitting} aria-busy={isSubmitting} className="w-full">
                {isSubmitting ? (
                  <>
                    <span className="size-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Envoi en cours...
                  </>
                ) : (
                  <>
                    <Send />
                    {undelivered && !ORDERING_ENABLED ? "Réessayer l’envoi" : "Envoyer le message"}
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

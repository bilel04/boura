"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCart } from "@/contexts/cart";
import { useCreateOrder } from "@/hooks/use-orders";
import {
  checkoutFormSchema,
  phoneOf,
  type CheckoutFormSchema,
} from "@/lib/validation/checkout";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Check,
  Loader2,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CheckoutStep, CreateOrderDTO } from "@/lib/api/types";
import { DeliveryType } from "@/lib/api/types";
import { bouquetsService } from "@/lib/api/bouquets-service";
import { ApiError } from "@/lib/api/client";
import Flatpickr from "react-flatpickr";
import { French } from "flatpickr/dist/l10n/fr.js";
import { format } from "date-fns/format";
import { useDeliveryZones, getDeliveryPrice } from "@/hooks/use-delivery-zones";
import { useSlots } from "@/hooks/use-slots";
import { formatPrice } from "@/lib/format";
import { trackingPath } from "@/lib/tracking-link";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";

const steps = [
  { number: 1, title: "Informations", description: "Vos coordonnées" },
  { number: 2, title: "Livraison", description: "Mode et date de livraison" },
  { number: 3, title: "Paiement", description: "Mode de paiement" },
  { number: 4, title: "Confirmation", description: "Vérification finale" },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { state: cartState, clearCart, updatePrices } = useCart();
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(1);
  const [isVisible, setIsVisible] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Un seul identifiant par passage : un envoi répété ne crée pas deux commandes
  const [clientRequestId] = useState(() => crypto.randomUUID());

  // Trigger animations on mount
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
    trigger,
    control,
    setError,
  } = useForm<CheckoutFormSchema>({
    resolver: zodResolver(checkoutFormSchema),
    mode: "onChange",
    defaultValues: {
      paymentMethod: "cash_on_delivery",
      deliveryType: DeliveryType.LIVRAISON,
    },
  });

  const createOrderMutation = useCreateOrder();

  const formData = useWatch({ control });

  const { data: deliveryZones, isLoading: zonesLoading } = useDeliveryZones();

  const deliveryPrice =
    formData.deliveryType === DeliveryType.LIVRAISON
      ? getDeliveryPrice(deliveryZones, formData.deliveryZone)
      : 0;

  // dd/MM/yyyy → yyyy-MM-dd, le format de l'API
  const isoDate = formData.deliveryDate?.split("/").reverse().join("-") ?? "";
  const quantity = cartState.items.reduce((sum, item) => sum + item.quantity, 0);
  const slots = useSlots(
    isoDate,
    formData.deliveryType ?? DeliveryType.LIVRAISON,
    quantity,
    cartState.items.flatMap((item) => (item.bouquetId ? [item.bouquetId] : [])),
    formData.deliveryType === DeliveryType.MAGASIN ? undefined : formData.deliveryZone,
  );
  const openSlots = slots.data?.filter((slot) => slot.available) ?? [];
  const selectedSlot = openSlots.find((slot) => slot.slotId === formData.slotId);

  // Rediriger si panier vide
  if (cartState.items.length === 0) {
    return (
      <PageShell className="flex items-center justify-center px-4">
        <div className="text-center max-w-md mx-auto">
          {/* Icon avec animation float */}
          <ShoppingBag className="w-20 h-20 text-gray-300 mx-auto mb-6 animate-float" />

          {/* Texte avec fade-in-up */}
          <h1 className="text-2xl font-bold text-gray-900 mb-4 animate-fade-in-up">
            Votre panier est vide
          </h1>
          <p
            className="text-gray-600 mb-6 animate-fade-in-up"
            style={{ animationDelay: "100ms" }}
          >
            Ajoutez des bouquets à votre panier avant de passer commande
          </p>

          {/* Button avec scale-in */}
          <Link
            href="/bouquets"
            className="inline-flex items-center gap-2 bg-brand text-white px-6 py-3 rounded-lg font-semibold 
                     hover:bg-brand-dark transition-all duration-300 
                     hover:-translate-y-1 hover:shadow-xl active:translate-y-0
                     animate-scale-in"
            style={{ animationDelay: "200ms" }}
          >
            Découvrir nos bouquets
          </Link>
        </div>
      </PageShell>
    );
  }

  const handleNext = async () => {
    let fieldsToValidate: (keyof CheckoutFormSchema)[] = [];

    if (currentStep === 1) {
      fieldsToValidate = ["firstName", "lastName", "email", "phone"];
    } else if (currentStep === 2) {
      fieldsToValidate = ["deliveryType", "deliveryDate", "slotId"];

      const isStepValid = await trigger(fieldsToValidate);

      // La personne jointe à la livraison est en Tunisie. L'erreur reste à cette étape :
      // un acheteur à l'étranger peut encore choisir le retrait
      if (
        formData.deliveryType === DeliveryType.LIVRAISON &&
        phoneOf(formData.phone ?? "")?.countryCallingCode !== "216"
      ) {
        setError("deliveryType", {
          type: "manual",
          message: "Pour une livraison, un numéro tunisien est nécessaire. Choisissez le retrait, ou changez votre numéro à l’étape précédente.",
        });
        return;
      }

      // Un créneau choisi pour une autre date ou un autre mode ne compte plus
      if (isStepValid && !selectedSlot) {
        setError("slotId", { type: "manual", message: "Choisissez un créneau disponible" });
        return;
      }

      if (isStepValid && formData.deliveryType === DeliveryType.LIVRAISON) {
        const address = formData.address;
        if (!address || address.trim().length < 5) {
          setError("address", {
            type: "manual",
            message: !address?.trim()
              ? "Ce champ est requis"
              : "Minimum 5 caractères",
          });
          return;
        }

        if (!formData.deliveryZone) {
          setError("deliveryZone", {
            type: "manual",
            message: "La zone de livraison est requise",
          });
          return;
        }
      }

      if (isStepValid) {
        setCurrentStep((prev) => (prev + 1) as CheckoutStep);
      }
      return;
    } else if (currentStep === 3) {
      fieldsToValidate = ["paymentMethod"];
    }

    const isStepValid = await trigger(fieldsToValidate);

    if (isStepValid && currentStep < 4) {
      setCurrentStep((prev) => (prev + 1) as CheckoutStep);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setSubmitError(null);
      setCurrentStep((prev) => (prev - 1) as CheckoutStep);
    }
  };

  const onSubmit = async (data: CheckoutFormSchema) => {
    const orderData: CreateOrderDTO = {
      customerName: `${data.firstName} ${data.lastName}`,
      customerEmail: data.email,
      customerPhone: data.phone,
      deliveryType: data.deliveryType as DeliveryType,
      deliveryAddress:
        data.deliveryType === DeliveryType.LIVRAISON ? data.address : undefined,
      deliveryZone:
        data.deliveryType === DeliveryType.LIVRAISON
          ? data.deliveryZone
          : undefined,
      deliveryDate: data.deliveryDate.split("/").reverse().join("-"),
      slotId: data.slotId,
      clientRequestId,
      deliveryNotes: data.deliveryNotes,
      items: cartState.items.map((item) => ({
        productType: "BOUQUET",
        bouquetId: item.bouquetId,
        bouquetName: item.name,
        bouquetImage: item.imageUrl,
        quantity: item.quantity,
        unitPrice: Number(item.price),
      })),
    };

    setSubmitError(null);

    try {
      const order = await createOrderMutation.mutateAsync(orderData);
      clearCart();
      router.push(trackingPath(order.orderNumber, order.verificationToken));
    } catch (error) {
      if (error instanceof ApiError) {
        // Un 409 peut aussi dire « créneau complet » : seul le prix demande une relecture
        if (error.statusCode === 409 && error.message.startsWith("Le prix")) {
          try {
            const prices = await Promise.all(cartState.items.map(async item => {
              const bouquet = await bouquetsService.getBouquetBySlug(item.slug);
              const price = bouquet.effectivePrice ?? bouquet.price;
              if (price == null) throw new Error("Prix indisponible");
              return [item.bouquetId, price] as const;
            }));
            updatePrices(Object.fromEntries(prices));
            setSubmitError("Les prix du panier ont été actualisés. Vérifiez le total puis confirmez à nouveau.");
          } catch {
            setSubmitError("Impossible d’actualiser les prix. Vérifiez votre panier avant de réessayer.");
          }
        } else {
          setSubmitError(error.message);
          void slots.refetch();
        }
      } else {
        setSubmitError("Une erreur inattendue est survenue. Veuillez réessayer.");
      }
    }
  };

  return (
    <PageShell>
      <Container className="max-w-6xl py-8">
        {/* Header avec animation */}
        <div
          className={`text-center mb-8 transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
          }`}
        >
          <div className="inline-flex items-center gap-2 mb-2">
            <Sparkles className="w-5 h-5 text-gold animate-pulse-soft" />
            <h1
              className="text-3xl md:text-4xl font-bold text-brand font-heading"
            >
              Finaliser ma commande
            </h1>
            <Sparkles className="w-5 h-5 text-gold animate-pulse-soft" />
          </div>
          <p className="text-gray-600">
            Complétez votre commande en quelques étapes
          </p>
        </div>

        {/* Progress Steps avec animations */}
        <div
          className="mb-8 animate-fade-in-scale"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center flex-1">
                {/* Step Circle avec transition */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold 
                              transition-all duration-700 transform
                              ${
                                currentStep > step.number
                                  ? "bg-green-500 text-white scale-110"
                                  : currentStep === step.number
                                    ? "bg-brand text-white scale-110 animate-pulse-soft"
                                    : "bg-gray-300 text-gray-600 scale-100"
                              }`}
                  >
                    {currentStep > step.number ? (
                      <Check className="w-5 h-5 animate-scale-in" />
                    ) : (
                      step.number
                    )}
                  </div>
                  <div className="mt-2 text-center hidden md:block">
                    <p
                      className={`text-md font-semibold transition-colors duration-300 ${
                        currentStep >= step.number
                          ? "text-gray-900"
                          : "text-gray-500"
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="text-xs text-gray-500">{step.description}</p>
                  </div>
                </div>

                {/* Connector Line avec transition */}
                {index < steps.length - 1 && (
                  <div
                    className={`h-1 flex-1 mx-2 transition-all duration-500 ${
                      currentStep > step.number ? "bg-green-500" : "bg-gray-300"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form Section */}
          <div className="lg:col-span-2">
            <div
              className="bg-white rounded-lg shadow-sm p-6 md:p-8 animate-fade-in"
              style={{ animationDelay: "200ms" }}
            >
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* Étape 1: Informations avec key pour forcer re-render */}
                {currentStep === 1 && (
                  <div
                    key="step-1"
                    className="space-y-6 animate-fade-in scale-100"
                  >
                    <h2
                      className="text-2xl font-bold text-brand mb-6 font-heading"
                    >
                      Vos informations
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Prénom */}
                      <div className="group">
                        <label className="block text-md font-medium text-gray-700 mb-2 transition-colors duration-300">
                          Prénom *
                        </label>
                        <input
                          type="text"
                          {...register("firstName")}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                   focus:ring-2 focus:ring-brand focus:border-transparent 
                                   transition-all duration-300 group-hover:border-gray-400"
                          placeholder="Mohamed"
                        />
                        {errors.firstName && (
                          <p className="mt-1 text-md text-red-600 animate-fade-in">
                            {errors.firstName.message}
                          </p>
                        )}
                      </div>

                      {/* Nom */}
                      <div className="group">
                        <label className="block text-md font-medium text-gray-700 mb-2 transition-colors duration-300">
                          Nom *
                        </label>
                        <input
                          type="text"
                          {...register("lastName")}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                   focus:ring-2 focus:ring-brand focus:border-transparent 
                                   transition-all duration-300 group-hover:border-gray-400"
                          placeholder="Ben Ahmed"
                        />
                        {errors.lastName && (
                          <p className="mt-1 text-md text-red-600 animate-fade-in">
                            {errors.lastName.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Email */}
                    <div className="group">
                      <label className="block text-md font-medium text-gray-700 mb-2">
                        Email *
                      </label>
                      <input
                        type="email"
                        {...register("email")}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                 focus:ring-2 focus:ring-brand focus:border-transparent 
                                 transition-all duration-300 group-hover:border-gray-400"
                        placeholder="exemple@email.com"
                      />
                      {errors.email && (
                        <p className="mt-1 text-md text-red-600 animate-fade-in">
                          {errors.email.message}
                        </p>
                      )}
                    </div>

                    {/* Téléphone */}
                    <div className="group">
                      <label className="block text-md font-medium text-gray-700 mb-2">
                        Téléphone *
                      </label>
                      <input
                        type="tel"
                        {...register("phone")}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                 focus:ring-2 focus:ring-brand focus:border-transparent 
                                 transition-all duration-300 group-hover:border-gray-400"
                        placeholder="12 345 678"
                      />
                      {errors.phone && (
                        <p className="mt-1 text-md text-red-600 animate-fade-in">
                          {errors.phone.message}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Étape 2: Livraison */}
                {currentStep === 2 && (
                  <div key="step-2" className="space-y-6 animate-fade-in-scale">
                    <h2
                      className="text-2xl font-bold text-brand mb-6 font-heading"
                    >
                      Livraison
                    </h2>

                    {/* Type de livraison */}
                    <div className="space-y-3">
                      <label className="block text-md font-medium text-gray-700 mb-2">
                        Mode de livraison *
                      </label>

                      <div className="space-y-3">
                        <label
                          className="flex items-start p-4 border-2 border-gray-300 rounded-lg cursor-pointer 
                                       hover:border-brand transition-all duration-300 
                                       hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
                        >
                          <input
                            type="radio"
                            {...register("deliveryType")}
                            value={DeliveryType.LIVRAISON}
                            className="mt-1 mr-3"
                          />
                          <div>
                            <p className="font-semibold text-gray-900">
                              Livraison à domicile
                            </p>
                            <p className="text-md text-gray-600">
                              Recevez votre commande chez vous
                            </p>
                          </div>
                        </label>

                        <label
                          className="flex items-start p-4 border-2 border-gray-300 rounded-lg cursor-pointer 
                                       hover:border-brand transition-all duration-300 
                                       hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
                        >
                          <input
                            type="radio"
                            {...register("deliveryType")}
                            value={DeliveryType.MAGASIN}
                            className="mt-1 mr-3"
                          />
                          <div>
                            <p className="font-semibold text-gray-900">
                              Retrait en magasin
                            </p>
                            <p className="text-md text-gray-600">
                              Venez récupérer votre commande
                            </p>
                          </div>
                        </label>
                      </div>
                    </div>

                    {errors.deliveryType && (
                      <p role="alert" className="text-md text-red-600">
                        {errors.deliveryType.message}
                      </p>
                    )}

                    {/* Adresse si livraison */}
                    {formData.deliveryType === DeliveryType.LIVRAISON && (
                      <>
                        <div className="group animate-fade-in-scale">
                          <label className="block text-md font-medium text-gray-700 mb-2">
                            Adresse de livraison *
                          </label>
                          <textarea
                            {...register("address")}
                            rows={3}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                   focus:ring-2 focus:ring-brand focus:border-transparent 
                                   transition-all duration-300 group-hover:border-gray-400"
                            placeholder="Rue, numéro, ville..."
                          />
                          {errors.address && (
                            <p className="mt-1 text-md text-red-600 animate-fade-in">
                              {errors.address.message}
                            </p>
                          )}
                        </div>

                        <div
                          className="group animate-fade-in-scale"
                          style={{ animationDelay: "50ms" }}
                        >
                          <label className="block text-md font-medium text-gray-700 mb-2">
                            Zone de livraison *
                          </label>
                          <select
                            {...register("deliveryZone")}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                      focus:ring-2 focus:ring-brand focus:border-transparent 
                                      transition-all duration-300 group-hover:border-gray-400"
                            disabled={zonesLoading}
                          >
                            <option value="">
                              {zonesLoading
                                ? "Chargement..."
                                : "Sélectionner votre zone"}
                            </option>
                            {deliveryZones?.map((zone) => (
                              <option key={zone.id} value={zone.name}>
                                {zone.name} ({formatPrice(zone.price)})
                              </option>
                            ))}
                          </select>
                          {errors.deliveryZone && (
                            <p className="mt-1 text-md text-red-600 animate-fade-in">
                              {errors.deliveryZone.message}
                            </p>
                          )}
                          {formData.deliveryZone && (
                            <p className="mt-2 text-md text-gray-600 animate-fade-in">
                              💡 Frais de livraison :{" "}
                              <strong>{formatPrice(deliveryPrice)}</strong>
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {/* Date et heure */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="group">
                        <label className="block text-md font-medium text-gray-700 mb-2">
                          Date *
                        </label>
                        <Flatpickr
                          options={{
                            locale: French,
                            dateFormat: "d/m/Y",
                            minDate: "today",
                          }}
                          onChange={(dates) => {
                            if (dates[0]) {
                              setValue(
                                "deliveryDate",
                                format(dates[0], "dd/MM/yyyy"),
                              );
                            }
                          }}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                   focus:ring-2 focus:ring-brand focus:border-transparent 
                                   transition-all duration-300 group-hover:border-gray-400"
                          placeholder="Choisir une date"
                        />
                        {errors.deliveryDate && (
                          <p className="mt-1 text-md text-red-600 animate-fade-in">
                            {errors.deliveryDate.message}
                          </p>
                        )}
                      </div>

                      <div className="group">
                        <label className="block text-md font-medium text-gray-700 mb-2">
                          Créneau *
                        </label>
                        <select
                          {...register("slotId")}
                          aria-label="Créneau"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                   focus:ring-2 focus:ring-brand focus:border-transparent 
                                   transition-all duration-300 group-hover:border-gray-400"
                          disabled={!openSlots.length}
                        >
                          <option value="">
                            {slots.isFetching ? "Chargement..." : "Sélectionner"}
                          </option>
                          {openSlots.map((slot) => (
                            <option key={slot.slotId} value={slot.slotId}>
                              {slot.startTime} – {slot.endTime}
                              {slot.remaining ? ` (plus que ${slot.remaining})` : ""}
                            </option>
                          ))}
                        </select>
                        {errors.slotId && (
                          <p className="mt-1 text-md text-red-600 animate-fade-in">
                            {errors.slotId.message}
                          </p>
                        )}
                        {!isoDate && (
                          <p className="mt-1 text-md text-gray-600">Choisissez d’abord une date</p>
                        )}
                        {slots.isSuccess && !openSlots.length && (
                          <p role="status" className="mt-1 text-md text-gray-600">
                            Aucun créneau disponible ce jour-là. Choisissez une autre date.
                          </p>
                        )}
                        {slots.isError && (
                          <p role="alert" className="mt-1 text-md text-red-600">
                            Créneaux indisponibles. Réessayez dans un instant.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Étape 3: Paiement */}
                {currentStep === 3 && (
                  <div key="step-3" className="space-y-6 animate-fade-in-scale">
                    <h2
                      className="text-2xl font-bold text-brand mb-6 font-heading"
                    >
                      Mode de paiement
                    </h2>

                    <div className="space-y-3">
                      <label
                        className="flex items-start p-4 border-2 border-gray-300 rounded-lg cursor-pointer 
                                     hover:border-brand transition-all duration-300 
                                     hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
                      >
                        <input
                          type="radio"
                          {...register("paymentMethod")}
                          value="cash_on_delivery"
                          className="mt-1 mr-3"
                        />
                        <div>
                          <p className="font-semibold text-gray-900">
                            Paiement à la livraison
                          </p>
                          <p className="text-md text-gray-600">
                            Payez en espèces lors de la réception
                          </p>
                        </div>
                      </label>
                    </div>

                    <div className="group">
                      <label className="block text-md font-medium text-gray-700 mb-2">
                        Notes (optionnel)
                      </label>
                      <textarea
                        {...register("deliveryNotes")}
                        rows={4}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                 focus:ring-2 focus:ring-brand focus:border-transparent 
                                 transition-all duration-300 group-hover:border-gray-400"
                        placeholder="Instructions de livraison, message pour le destinataire..."
                      />
                    </div>
                  </div>
                )}

                {/* Étape 4: Confirmation */}
                {currentStep === 4 && (
                  <div key="step-4" className="space-y-6 animate-fade-in-scale">
                    <h2
                      className="text-2xl font-bold text-brand mb-6 font-heading"
                    >
                      Vérifiez votre commande
                    </h2>

                    <div className="space-y-4">
                      <div
                        className="bg-gray-50 p-4 rounded-lg animate-fade-in"
                        style={{ animationDelay: "50ms" }}
                      >
                        <h3 className="font-semibold mb-2">
                          Informations personnelles
                        </h3>
                        <p className="text-md text-gray-600">
                          {formData.firstName} {formData.lastName}
                        </p>
                        <p className="text-md text-gray-600">
                          {formData.email}
                        </p>
                        <p className="text-md text-gray-600">
                          {formData.phone}
                        </p>
                      </div>

                      <div
                        className="bg-gray-50 p-4 rounded-lg animate-fade-in"
                        style={{ animationDelay: "100ms" }}
                      >
                        <h3 className="font-semibold mb-2">
                          {formData.deliveryType === "MAGASIN"
                            ? "Retrait en magasin"
                            : "Livraison à domicile"}
                        </h3>
                        {formData.deliveryType === DeliveryType.LIVRAISON && (
                          <>
                            <p className="text-md text-gray-600">
                              {formData.address}
                            </p>
                            <p className="text-md text-gray-600 mt-1">
                              Zone : <strong>{formData.deliveryZone}</strong> (
                              {formatPrice(deliveryPrice)})
                            </p>
                          </>
                        )}
                        <p className="text-md text-gray-600">
                          Le {formData.deliveryDate}
                          {selectedSlot && `, de ${selectedSlot.startTime} à ${selectedSlot.endTime}`}
                        </p>
                      </div>

                      <div
                        className="bg-gray-50 p-4 rounded-lg animate-fade-in"
                        style={{ animationDelay: "150ms" }}
                      >
                        <h3 className="font-semibold mb-2">Mode de paiement</h3>
                        <p className="text-md text-gray-600">
                          {formData.paymentMethod === "cash_on_delivery"
                            ? "Paiement à la livraison"
                            : "Virement bancaire"}
                        </p>
                      </div>

                      {formData.deliveryNotes && (
                        <div
                          className="bg-gray-50 p-4 rounded-lg animate-fade-in"
                          style={{ animationDelay: "200ms" }}
                        >
                          <h3 className="font-semibold mb-2">Notes</h3>
                          <p className="text-md text-gray-600">
                            {formData.deliveryNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Erreur de soumission */}
                {submitError && (
                  <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg animate-fade-in">
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700">{submitError}</p>
                  </div>
                )}

                {/* Navigation Buttons avec animations */}
                <div className="mt-8 flex items-center justify-between pt-6 border-t border-current">
                  <button
                    type="button"
                    onClick={handlePrevious}
                    disabled={currentStep === 1}
                    className="flex items-center gap-2 px-6 py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 
                             hover:bg-gray-50 transition-all duration-300 
                             hover:-translate-y-0.5 active:translate-y-0
                             disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                    Précédent
                  </button>

                  {/* Distinct keys: without them React reuses the node and the
                      click on "Suivant" at step 3 submits the form. */}
                  {currentStep < 4 ? (
                    <button
                      key="next"
                      type="button"
                      onClick={handleNext}
                      className="flex items-center gap-2 px-6 py-3 bg-brand text-white rounded-lg font-semibold 
                               hover:bg-brand-dark transition-all duration-300 
                               hover:-translate-y-1 hover:shadow-xl active:translate-y-0 cursor-pointer"
                    >
                      Suivant
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  ) : (
                    <button
                      key="submit"
                      type="submit"
                      disabled={createOrderMutation.isPending}
                      className="flex items-center gap-2 px-8 py-3 bg-brand text-white rounded-lg font-semibold 
                               hover:bg-brand-dark transition-all duration-300 
                               hover:-translate-y-1 hover:shadow-xl active:translate-y-0
                               disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                    >
                      {createOrderMutation.isPending ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Traitement...
                        </>
                      ) : (
                        <>
                          Confirmer la commande
                          <Check className="w-5 h-5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Récapitulatif Commande avec animation */}
          <div className="lg:col-span-1">
            <div
              className="bg-white rounded-lg shadow-sm p-6 sticky top-24 animate-fade-in-scale"
              style={{ animationDelay: "300ms" }}
            >
              <h3 className="text-lg font-bold text-gray-900 mb-4">
                Votre commande
              </h3>

              <div className="space-y-4 mb-6">
                {cartState.items.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex gap-3 animate-fade-in"
                    style={{ animationDelay: `${350 + index * 50}ms` }}
                  >
                    <div className="relative w-16 h-16 flex-shrink-0 rounded overflow-hidden bg-gray-100">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          className="object-cover transition-transform duration-300 hover:scale-110"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          🌸
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-md font-medium text-gray-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-md text-gray-600">
                        Qté: {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-md font-semibold text-gray-900">
                        {formatPrice(item.price * item.quantity)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-current pt-4 space-y-2">
                <div className="flex justify-between text-md">
                  <span className="text-gray-600">Sous-total</span>
                  <span className="font-semibold">
                    {formatPrice(cartState.total)}
                  </span>
                </div>
                {((formData.deliveryType === DeliveryType.LIVRAISON &&
                  formData.deliveryZone) ||
                  formData.deliveryType === DeliveryType.MAGASIN) && (
                  <div className="flex justify-between text-md">
                    <span className="text-gray-600">Livraison</span>
                    <span
                      className={`font-semibold ${
                        deliveryPrice > 0 ? "text-gray-900" : "text-green-600"
                      }`}
                    >
                      {deliveryPrice > 0
                        ? `${formatPrice(deliveryPrice)}`
                        : "Gratuite"}
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-current mt-4 pt-4">
                <div className="flex justify-between items-baseline">
                  <span className="text-lg font-bold text-gray-900">Total</span>
                  <span className="text-2xl font-bold text-gold">
                    {formatPrice(cartState.total + deliveryPrice)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </PageShell>
  );
}

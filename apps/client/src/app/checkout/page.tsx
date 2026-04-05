"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCart } from "@/contexts/cart";
import { useCreateOrder } from "@/hooks/use-orders";
import {
  checkoutFormSchema,
  type CheckoutFormSchema,
} from "@/lib/validation/checkout";
import { ChevronLeft, ChevronRight, Check, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CheckoutStep, CreateOrderDTO } from "@/lib/api/types";
import { DeliveryType } from "@/lib/api/types";
import Flatpickr from "react-flatpickr";
import { French } from "flatpickr/dist/l10n/fr.js";
import { format } from "date-fns/format";

const steps = [
  { number: 1, title: "Informations", description: "Vos coordonnées" },
  { number: 2, title: "Livraison", description: "Mode et date de livraison" },
  { number: 3, title: "Paiement", description: "Mode de paiement" },
  { number: 4, title: "Confirmation", description: "Vérification finale" },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { state: cartState, clearCart } = useCart();
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(1);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
    trigger,
    watch,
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

  const formData = watch();

  // Rediriger si panier vide
  if (cartState.items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 mt-48">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Votre panier est vide
          </h1>
          <p className="text-gray-600 mb-6">
            Ajoutez des bouquets à votre panier avant de passer commande
          </p>
          <Link
            href="/bouquets"
            className="inline-block bg-[#2d5f3f] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[#1d4f2f] transition"
          >
            Découvrir nos bouquets
          </Link>
        </div>
      </div>
    );
  }

  const handleNext = async () => {
    let fieldsToValidate: (keyof CheckoutFormSchema)[] = [];

    if (currentStep === 1) {
      fieldsToValidate = ["firstName", "lastName", "email", "phone"];
    } else if (currentStep === 2) {
      fieldsToValidate = ["deliveryType", "deliveryDate", "deliveryTime"];

      const isStepValid = await trigger(fieldsToValidate);

      if (isStepValid && formData.deliveryType === "LIVRAISON") {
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
      setCurrentStep((prev) => (prev - 1) as CheckoutStep);
    }
  };

  const onSubmit = async (data: CheckoutFormSchema) => {
    const totalAmount = cartState.total;

    // Convertir dd/MM/yyyy → yyyy-MM-dd pour l'API
    const [day, month, year] = data.deliveryDate.split("/");
    const isoDate = `${year}-${month}-${day}`;

    const orderData: CreateOrderDTO = {
      customerName: `${data.firstName} ${data.lastName}`,
      customerEmail: data.email,
      customerPhone: data.phone,
      deliveryType: data.deliveryType as DeliveryType,
      deliveryAddress:
        data.deliveryType === DeliveryType.LIVRAISON ? data.address : undefined,
      deliveryDate: isoDate,
      deliveryTime: data.deliveryTime,
      deliveryNotes: data.deliveryNotes,
      totalAmount,
      items: cartState.items.map((item) => ({
        productType: "BOUQUET",
        bouquetId: item.bouquetId,
        bouquetName: item.name,
        bouquetImage: item.imageUrl,
        quantity: item.quantity,
        unitPrice: Number(item.price),
      })),
    };

    try {
      const order = await createOrderMutation.mutateAsync(orderData);

      // Vider le panier
      clearCart();

      // Rediriger vers page de confirmation
      router.push(
        `/order-confirmation/${order.orderNumber}?token=${order.verificationToken}`,
      );
    } catch (error) {
      console.error("Erreur lors de la création de la commande:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 mt-48 transition-colors duration-500">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center flex-1">
                {/* Step Circle */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-colors ${
                      currentStep > step.number
                        ? "bg-green-500 text-white"
                        : currentStep === step.number
                          ? "bg-[#2d5f3f] text-white"
                          : "bg-gray-300 text-gray-600"
                    }`}
                  >
                    {currentStep > step.number ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      step.number
                    )}
                  </div>
                  <div className="mt-2 text-center hidden md:block">
                    <p className="text-sm font-semibold text-gray-900">
                      {step.title}
                    </p>
                    <p className="text-xs text-gray-500">{step.description}</p>
                  </div>
                </div>

                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div
                    className={`h-1 flex-1 mx-2 transition-colors ${
                      currentStep > step.number ? "bg-green-500" : "bg-gray-300"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Formulaire */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm p-6 md:p-8">
              <form onSubmit={handleSubmit(onSubmit)}>
                {/* Étape 1: Informations personnelles */}
                {currentStep === 1 && (
                  <div className="space-y-6">
                    <h2
                      className="text-2xl font-bold text-[#2d5f3f] mb-6"
                      style={{ fontFamily: "Playfair Display, serif" }}
                    >
                      Vos informations
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Prénom *
                        </label>
                        <input
                          {...register("firstName")}
                          type="text"
                          className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent ${
                            errors.firstName
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                          placeholder="Jean"
                        />
                        {errors.firstName && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.firstName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Nom *
                        </label>
                        <input
                          {...register("lastName")}
                          type="text"
                          className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent ${
                            errors.lastName
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                          placeholder="Dupont"
                        />
                        {errors.lastName && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.lastName.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Email *
                      </label>
                      <input
                        {...register("email")}
                        type="email"
                        className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent ${
                          errors.email ? "border-red-500" : "border-gray-300"
                        }`}
                        placeholder="jean.dupont@example.com"
                      />
                      {errors.email && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.email.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Téléphone *
                      </label>
                      <input
                        {...register("phone")}
                        type="tel"
                        className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent ${
                          errors.phone ? "border-red-500" : "border-gray-300"
                        }`}
                        placeholder="+216 12 345 678"
                      />
                      {errors.phone && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.phone.message}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Étape 2: Mode de récupération, date et heure */}
                {currentStep === 2 && (
                  <div className="space-y-6">
                    <h2
                      className="text-2xl font-bold text-[#2d5f3f] mb-6"
                      style={{ fontFamily: "Playfair Display, serif" }}
                    >
                      Livraison
                    </h2>

                    {/* Type de récupération */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-3">
                        Mode de récupération *
                      </label>
                      <div className="grid grid-cols-2 gap-4">
                        <label
                          className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                            formData.deliveryType === "LIVRAISON"
                              ? "border-[#2d5f3f] bg-[#2d5f3f]/5"
                              : "border-gray-300 hover:border-[#2d5f3f]"
                          }`}
                        >
                          <input
                            {...register("deliveryType")}
                            type="radio"
                            value="LIVRAISON"
                            className="mr-3"
                          />
                          <div>
                            <p className="font-semibold text-gray-900">
                              Livraison
                            </p>
                            <p className="text-xs text-gray-500">À domicile</p>
                          </div>
                        </label>

                        <label
                          className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                            formData.deliveryType === "MAGASIN"
                              ? "border-[#2d5f3f] bg-[#2d5f3f]/5"
                              : "border-gray-300 hover:border-[#2d5f3f]"
                          }`}
                        >
                          <input
                            {...register("deliveryType")}
                            type="radio"
                            value="MAGASIN"
                            className="mr-3"
                          />
                          <div>
                            <p className="font-semibold text-gray-900">
                              Retrait magasin
                            </p>
                            <p className="text-xs text-gray-500">En boutique</p>
                          </div>
                        </label>
                      </div>
                      {errors.deliveryType && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.deliveryType.message}
                        </p>
                      )}
                    </div>

                    {/* Adresse (seulement pour livraison à domicile) */}
                    {formData.deliveryType === "LIVRAISON" && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Adresse complète *
                        </label>
                        <input
                          {...register("address")}
                          type="text"
                          className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent ${
                            errors.address
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                          placeholder="12 Rue de la République, Apt 4"
                        />
                        {errors.address && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.address.message}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Date et Heure souhaitées */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date et heure souhaitées *
                      </label>
                      <Flatpickr
                        options={{
                          minDate: "today",
                          dateFormat: "d/m/Y H:i",
                          locale: French,
                          time_24hr: true,
                          enableTime: true,
                          minuteIncrement: 15,
                        }}
                        onChange={([date]) => {
                          setValue("deliveryDate", format(date, "dd/MM/yyyy"));
                          setValue("deliveryTime", format(date, "HH:mm"));
                        }}
                        className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent ${
                          errors.deliveryDate
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                      />
                      {errors.deliveryDate && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.deliveryDate.message}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Étape 3: Paiement */}
                {currentStep === 3 && (
                  <div className="space-y-6">
                    <h2
                      className="text-2xl font-bold text-[#2d5f3f] mb-6"
                      style={{ fontFamily: "Playfair Display, serif" }}
                    >
                      Mode de paiement
                    </h2>

                    <div className="space-y-4">
                      <label className="flex items-start p-4 border-2 rounded-lg cursor-pointer hover:border-[#2d5f3f] transition-colors">
                        <input
                          {...register("paymentMethod")}
                          type="radio"
                          value="cash_on_delivery"
                          className="mt-1 mr-3"
                        />
                        <div>
                          <p className="font-semibold text-gray-900">
                            Paiement à la livraison
                          </p>
                          <p className="text-sm text-gray-600">
                            Payez en espèces lors de la réception
                          </p>
                        </div>
                      </label>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Notes (optionnel)
                      </label>
                      <textarea
                        {...register("deliveryNotes")}
                        rows={4}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent"
                        placeholder="Instructions de livraison, message pour le destinataire..."
                      />
                    </div>
                  </div>
                )}

                {/* Étape 4: Confirmation */}
                {currentStep === 4 && (
                  <div className="space-y-6">
                    <h2
                      className="text-2xl font-bold text-[#2d5f3f] mb-6"
                      style={{ fontFamily: "Playfair Display, serif" }}
                    >
                      Vérifiez votre commande
                    </h2>

                    <div className="space-y-4">
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <h3 className="font-semibold mb-2">
                          Informations personnelles
                        </h3>
                        <p className="text-sm text-gray-600">
                          {formData.firstName} {formData.lastName}
                        </p>
                        <p className="text-sm text-gray-600">
                          {formData.email}
                        </p>
                        <p className="text-sm text-gray-600">
                          {formData.phone}
                        </p>
                      </div>

                      <div className="bg-gray-50 p-4 rounded-lg">
                        <h3 className="font-semibold mb-2">
                          {formData.deliveryType === "MAGASIN"
                            ? "Retrait en magasin"
                            : "Livraison à domicile"}
                        </h3>
                        {formData.deliveryType === "LIVRAISON" && (
                          <p className="text-sm text-gray-600">
                            {formData.address}
                          </p>
                        )}
                        <p className="text-sm text-gray-600">
                          Le {formData.deliveryDate}
                        </p>
                      </div>

                      <div className="bg-gray-50 p-4 rounded-lg">
                        <h3 className="font-semibold mb-2">Mode de paiement</h3>
                        <p className="text-sm text-gray-600">
                          {formData.paymentMethod === "cash_on_delivery"
                            ? "Paiement à la livraison"
                            : "Virement bancaire"}
                        </p>
                      </div>

                      {formData.deliveryNotes && (
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h3 className="font-semibold mb-2">Notes</h3>
                          <p className="text-sm text-gray-600">
                            {formData.deliveryNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="mt-8 flex items-center justify-between pt-6 border-t">
                  <button
                    type="button"
                    onClick={handlePrevious}
                    disabled={currentStep === 1}
                    className="flex items-center gap-2 px-6 py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-5 h-5" />
                    Précédent
                  </button>

                  {currentStep < 4 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="flex items-center gap-2 px-6 py-3 bg-[#2d5f3f] text-white rounded-lg font-semibold hover:bg-[#1d4f2f] transition"
                    >
                      Suivant
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={createOrderMutation.isPending}
                      className="flex items-center gap-2 px-8 py-3 bg-[#2d5f3f] text-white rounded-lg font-semibold hover:bg-[#1d4f2f] transition disabled:opacity-50 disabled:cursor-not-allowed"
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

          {/* Récapitulatif Commande */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6 sticky top-24">
              <h3 className="text-lg font-bold text-gray-900 mb-4">
                Votre commande
              </h3>

              <div className="space-y-4 mb-6">
                {cartState.items.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <div className="relative w-16 h-16 flex-shrink-0 rounded overflow-hidden bg-gray-100">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          🌸
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-sm text-gray-600">
                        Qté: {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">
                        {(item.price * item.quantity).toFixed(2)} TND
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Sous-total</span>
                  <span className="font-semibold">
                    {cartState.total.toFixed(2)} TND
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Livraison</span>
                  <span className="font-semibold text-green-600">Gratuite</span>
                </div>
              </div>

              <div className="border-t mt-4 pt-4">
                <div className="flex justify-between items-baseline">
                  <span className="text-lg font-bold text-gray-900">Total</span>
                  <span className="text-2xl font-bold text-[#d4af37]">
                    {cartState.total.toFixed(2)} TND
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

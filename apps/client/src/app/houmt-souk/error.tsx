"use client";

import { ErrorScreen } from "@/components/errors/error-screen";

// « Réessayer » recharge la page : elle est rendue par le serveur, qui doit rappeler l'API
export default function HoumtSoukError() {
  return <ErrorScreen />;
}

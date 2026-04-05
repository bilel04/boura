import OrderVerifyClient from "@/components/OrderVerifyClient";
import { Suspense } from "react";

export default function OrderVerifyPage() {
  return (
    <Suspense fallback={<div>Chargement...</div>}>
      <OrderVerifyClient />
    </Suspense>
  );
}

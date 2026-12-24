import { redirect } from "next/navigation";
import { ORDERING_ENABLED } from "@/lib/features";

// Closing online ordering closes the way to a new order, nothing else: the
// tracking pages stay open for the orders already placed.
export function ClosedWhenNotOrdering({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!ORDERING_ENABLED) {
    redirect("/commande-en-ligne");
  }

  return children;
}

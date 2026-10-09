import { redirect } from "next/navigation";
import { ORDERING_ENABLED } from "@/lib/features";

// Every ordering screen lives in this group, so closing online ordering is
// this one redirect and none of the pages has to know about it.
export default function CommandeLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!ORDERING_ENABLED) {
    redirect("/commande-en-ligne");
  }

  return children;
}

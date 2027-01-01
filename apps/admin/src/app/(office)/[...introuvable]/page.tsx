import { notFound } from "next/navigation";

/**
 * Deux gabarits racines : une adresse inconnue n'en aurait aucun. Elle passe par
 * celui du back-office, avec sa page introuvable.
 */
export default function UnknownPage() {
  notFound();
}

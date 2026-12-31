import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-content-center justify-items-center gap-4 px-4 text-center">
      <h1 className="font-heading text-2xl">Page introuvable</h1>
      <Link href="/dashboard" className="text-primary underline underline-offset-2">
        Retour au tableau de bord
      </Link>
    </main>
  );
}

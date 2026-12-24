"use client";

import { SettingsView } from "@/components/shared/Settings/SettingsView";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/session";
import { LockKeyhole } from "lucide-react";
import Link from "next/link";

export default function SettingsPage() {
  const { data: user } = useCurrentUser();
  if (!user) return null;

  return (
    <div className="min-w-0 bg-herbier-canvas p-4 sm:p-6">
      {user.role === "ADMIN" ? (
        <SettingsView />
      ) : (
        <section className="mx-auto max-w-lg space-y-4 rounded-xl border bg-card p-6 text-center">
          <LockKeyhole aria-hidden className="mx-auto size-6 text-primary" />
          <h1 className="font-heading text-2xl text-primary">Accès réservé</h1>
          <p>La page Réglages est réservée aux administrateurs.</p>
          <Button asChild className="min-h-11 rounded-full">
            <Link href="/dashboard">Retour au tableau de bord</Link>
          </Button>
        </section>
      )}
    </div>
  );
}

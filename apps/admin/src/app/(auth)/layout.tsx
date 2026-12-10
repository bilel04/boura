import Image from "next/image";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-herbier-canvas p-4 sm:p-8">
      <section className="grid w-full max-w-md gap-5 rounded-2xl border bg-card p-5 sm:p-8">
        <Image
          src="/logo.svg"
          alt="Boura by Cha"
          width={72}
          height={72}
          unoptimized
          className="size-[72px] object-contain"
        />
        {children}
      </section>
    </main>
  );
}

import Image from "next/image";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-herbier-canvas px-3 py-4 lg:grid lg:grid-cols-[31fr_33fr] lg:p-0">
      <div className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border lg:contents">
        <div className="lg:grid lg:place-items-center lg:bg-[color-mix(in_srgb,var(--secondary-container)_35%,var(--color-herbier-canvas))] lg:p-10">
          <div className="grid min-h-28 place-items-center rounded-b-[50%] bg-[var(--secondary-container)] lg:h-120 lg:w-full lg:max-w-[340px] lg:rounded-t-[170px] lg:rounded-b-2xl">
            <Image
              src="/logo.svg"
              alt="Boura by Cha"
              width={192}
              height={96}
              unoptimized
              className="h-20 w-36 object-contain lg:h-28 lg:w-56"
            />
          </div>
        </div>
        <div className="grid items-center px-4 pt-5 pb-4 lg:px-10 lg:py-12">
          <div className="mx-auto grid w-full max-w-[360px] gap-4">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}

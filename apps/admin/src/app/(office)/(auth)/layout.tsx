import { LOGO } from "@/components/shared/LoadError/logo";
import { Mosaic } from "@/components/shared/LoginForm/Mosaic";
import Image from "next/image";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-herbier-canvas lg:grid lg:h-dvh lg:grid-cols-2">
      <Mosaic />
      <div className="flex px-5 pt-6 pb-8 lg:overflow-y-auto lg:px-10 lg:py-10">
        <div className="mx-auto grid w-full max-w-[360px] gap-5 lg:my-auto">
          <Image
            src={LOGO.src}
            alt="Boura by Cha"
            width={LOGO.width}
            height={LOGO.height}
            unoptimized
            className="h-auto w-36 lg:w-44"
          />
          {children}
        </div>
      </div>
    </main>
  );
}

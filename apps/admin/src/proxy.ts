import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/lib/csp";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy({
    nonce,
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    storageUrl: process.env.SUPABASE_URL,
    dev: process.env.NODE_ENV === "development",
    framed: request.nextUrl.pathname === "/preview",
  });

  // Next.js lit le nonce dans l'en-tête de la requête et le pose sur ses scripts
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Aucune exception par extension : l'adresse d'une page peut en porter une (`/orders/x.png`)
  matcher: ["/((?!_next/static|_next/image).*)"],
};

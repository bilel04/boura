import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { contentSecurityPolicy } from "@/lib/csp";

/** Où renvoyer ce visiteur, selon sa session ; rien s'il peut rester. */
async function redirectTarget(request: NextRequest): Promise<string | null> {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname } = request.nextUrl;
  const isLoginPage = pathname.startsWith("/login");
  const isChangePasswordPage = pathname.startsWith("/change-password");

  if (!token && !isLoginPage) return "/login";
  if (token && isLoginPage) return "/";
  if (token?.mustChangePassword && !isChangePasswordPage) return "/change-password";
  if (token && !token.mustChangePassword && isChangePasswordPage) return "/dashboard";
  return null;
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy({
    nonce,
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    storageUrl: process.env.SUPABASE_URL,
    dev: process.env.NODE_ENV === "development",
  });

  const target = await redirectTarget(request);
  // Next.js lit le nonce dans l'en-tête de la requête et le pose sur ses scripts
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = target
    ? NextResponse.redirect(new URL(target, request.url))
    : NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.ico|.*\\.webmanifest).*)"],
};

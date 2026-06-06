import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function proxy(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname } = request.nextUrl;
  const isLoginPage = pathname.startsWith("/login");
  const isChangePasswordPage = pathname.startsWith("/change-password");

  if (!token && !isLoginPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (token && isLoginPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (token?.mustChangePassword && !isChangePasswordPage) {
    return NextResponse.redirect(new URL("/change-password", request.url));
  }

  if (token && !token.mustChangePassword && isChangePasswordPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.ico|.*\\.webmanifest).*)"],
};

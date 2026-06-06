import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { loginSchema } from "@/schemas/auth.schema";

const ACCESS_TOKEN_LIFETIME_MS = 15 * 60 * 1000;

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        try {
          const res = await fetch(`${process.env.API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: parsed.data.email,
              password: parsed.data.password,
            }),
          });

          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            const raw: unknown = Array.isArray(body.message)
              ? body.message[0]
              : body.message;
            const message =
              typeof raw === "string" && raw.length > 0
                ? raw
                : "Identifiants invalides";
            throw new Error(message);
          }

          const data = await res.json();

          return {
            id: data.user.id,
            email: data.user.email,
            name: data.user.name,
            role: data.user.role,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            mustChangePassword: data.user.mustChangePassword ?? false,
          };
        } catch (error) {
          if (error instanceof Error) throw error;
          throw new Error("Une erreur est survenue. Veuillez réessayer.");
        }
      },
    }),
  ],

  callbacks: {
    async redirect({ url, baseUrl }) {
      if (url.startsWith(baseUrl)) return url;
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      return baseUrl;
    },

    // The jwt callback intentionally does NOT refresh tokens.
    // Refresh is handled entirely client-side (session-refresh.ts) with a
    // module-level lock so concurrent requests never trigger duplicate calls.
    async jwt({ token, user, trigger, session: updateData }) {
      // Initial sign-in
      if (user) {
        return {
          ...token,
          accessToken: user.accessToken,
          refreshToken: user.refreshToken,
          accessTokenExpires: Date.now() + ACCESS_TOKEN_LIFETIME_MS,
          role: user.role,
          id: user.id,
          mustChangePassword: user.mustChangePassword,
        };
      }

      // Client called update() with new tokens from a successful refresh
      if (trigger === "update" && updateData) {
        return { ...token, ...updateData };
      }

      return token;
    },

    async session({ session, token }) {
      session.accessToken = token.accessToken;
      session.refreshToken = token.refreshToken;
      session.accessTokenExpires = token.accessTokenExpires;
      session.user.role = token.role;
      session.user.id = token.id;
      session.user.mustChangePassword = token.mustChangePassword;
      session.error = token.error;
      return session;
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60, // 24h  — matches refresh token lifetime
  },
};

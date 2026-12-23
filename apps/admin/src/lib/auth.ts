import type { Schemas } from "@boura/api-types";
import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { LOGIN_ERRORS, loginSchema } from "@/schemas/auth.schema";

const ACCESS_TOKEN_LIFETIME_MS = 15 * 60 * 1000;

// La connexion part de ce serveur : sans ces en-têtes, l'API compterait les
// mots de passe faux de toute la boutique sur une seule adresse.
function visitorHeaders(
  headers: Record<string, string | undefined> | undefined,
): Record<string, string> {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) return {};
  // La dernière valeur de X-Forwarded-For est ajoutée par l'hébergeur ;
  // les précédentes sont fournies par le visiteur.
  const address =
    headers?.["x-nf-client-connection-ip"] ??
    headers?.["x-real-ip"] ??
    headers?.["x-forwarded-for"]?.split(",").at(-1)?.trim();
  return {
    "X-Internal-Secret": secret,
    ...(address && { "X-Client-IP": address }),
  };
}

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const res = await fetch(`${process.env.API_URL}/auth/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...visitorHeaders(req?.headers),
          },
          body: JSON.stringify(parsed.data),
        }).catch(() => null);

        if (!res || res.status >= 500)
          throw new Error(LOGIN_ERRORS.unavailable);
        if (res.status === 429 || res.status === 423)
          throw new Error(LOGIN_ERRORS.rateLimited);
        if (!res.ok) throw new Error(LOGIN_ERRORS.invalid);

        const data = (await res.json()) as Schemas["AuthResponseDto"];
        return {
          id: data.user.id,
          email: data.user.email,
          name: data.user.name,
          role: data.user.role,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          mustChangePassword: data.user.mustChangePassword,
        };
      },
    }),
  ],

  callbacks: {
    async redirect({ url, baseUrl }) {
      // Comparer les origines : un préfixe accepterait `<baseUrl>.evil.com`
      if (!URL.canParse(url, baseUrl)) return baseUrl;
      const target = new URL(url, baseUrl);
      return target.origin === new URL(baseUrl).origin ? target.href : baseUrl;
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

      if (trigger !== "update" || !updateData) return token;

      if (
        updateData.verifyPasswordChange === true &&
        token.mustChangePassword
      ) {
        try {
          const response = await fetch(`${process.env.API_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${token.accessToken}` },
            cache: "no-store",
          });
          if (response.ok) {
            const user = (await response.json()) as Schemas["UserDto"];
            if (user.id === token.id && user.mustChangePassword === false) {
              return { ...token, mustChangePassword: false };
            }
          }
        } catch {
          // La session reste dans le parcours de changement jusqu’à vérification.
        }
        return token;
      }

      // La rotation remplace uniquement les données de jeton de l’API.
      if (
        typeof updateData.accessToken === "string" &&
        typeof updateData.refreshToken === "string" &&
        typeof updateData.accessTokenExpires === "number"
      ) {
        return {
          ...token,
          accessToken: updateData.accessToken,
          refreshToken: updateData.refreshToken,
          accessTokenExpires: updateData.accessTokenExpires,
          error: undefined,
        };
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

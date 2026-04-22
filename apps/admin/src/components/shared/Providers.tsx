"use client";

import { SessionProvider, useSession, signOut } from "next-auth/react";
import { useEffect } from "react";
import type { Session } from "next-auth";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { Sidebar } from "./Sidebar/Sidebar";
import { SidebarProvider } from "./Sidebar/SidebarContext";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationToastContainer } from "./Notification/NotificationToast";

function AppShell({ children }: { readonly children: React.ReactNode }) {
  const { status, data: session } = useSession();

  useEffect(() => {
    if (session?.error === "RefreshAccessTokenError") {
      signOut({ redirect: true, callbackUrl: "/login" });
    }
  }, [session]);

  // status ne sera jamais "loading" car la session est déjà connue
  // grâce au prop session passé à SessionProvider depuis le serveur
  const isAuthenticated = status === "authenticated";

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full overflow-x-hidden">
        {isAuthenticated && <Sidebar />}
        <main
          className={`flex-1 min-w-0 overflow-x-hidden ${isAuthenticated ? "lg:ml-64" : ""}`}
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}

function NotificationsLayer() {
  const { status } = useSession();
  if (status !== "authenticated") return null;
  return <NotificationsLayerInner />;
}

function NotificationsLayerInner() {
  useNotifications();
  return <NotificationToastContainer />;
}

interface ProvidersProps {
  readonly children: React.ReactNode;
  readonly  session: Session | null;
}

export function Providers({ children, session }: ProvidersProps) {
  return (
    // session prop hydrate le state côté client immédiatement —
    // useSession() retourne directement "authenticated" ou "unauthenticated"
    // sans passer par "loading", ce qui stoppe la boucle de re-renders
    <SessionProvider session={session}>
      <QueryClientProvider client={queryClient}>
        <AppShell>{children}</AppShell>
        <NotificationsLayer />
      </QueryClientProvider>
    </SessionProvider>
  );
}

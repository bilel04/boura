"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { Session } from "next-auth";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { SettingsNavigationProvider } from "./Settings/SettingsNavigation";
import { Sidebar } from "./Sidebar/Sidebar";
import { SidebarProvider } from "./Sidebar/SidebarContext";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationToastContainer } from "./Notification/NotificationToast";
import { registerSessionUpdate } from "@/lib/api/session-refresh";

// Registers NextAuth's update() so the client-side refresh in session-refresh.ts
// can persist new tokens to the cookie after a successful /auth/refresh call.
function SessionSync() {
  const { update } = useSession();
  useEffect(() => {
    registerSessionUpdate(async (data) => { await update(data); });
  }, [update]);
  return null;
}

function AppShell({ children }: { readonly children: React.ReactNode }) {
  const { status } = useSession();

  const isAuthenticated = status === "authenticated";
  // Horizontal clipping on this route leaves the viewport as the sticky footer’s scroll container.
  const overflow = usePathname() === "/settings" ? "overflow-x-clip" : "overflow-x-hidden";

  return (
    <SidebarProvider>
      <SessionSync />
      <div className={`flex min-h-screen w-full ${overflow}`}>
        {isAuthenticated && <Sidebar />}
        <main
          className={`flex-1 min-w-0 ${overflow} ${isAuthenticated ? "lg:ml-64" : ""}`}
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}

function NotificationsLayer() {
  const { data } = useSession();
  const admin = data?.user;
  if (!admin || admin.role !== "ADMIN" || admin.mustChangePassword) return null;
  return <NotificationsLayerInner key={admin.id} adminId={admin.id} />;
}

function NotificationsLayerInner({ adminId }: { adminId: string }) {
  useNotifications(adminId);
  return <NotificationToastContainer adminId={adminId} />;
}

interface ProvidersProps {
  readonly children: React.ReactNode;
  readonly session: Session | null;
}

export function Providers({ children, session }: ProvidersProps) {
  return (
    <SessionProvider session={session} refetchOnWindowFocus={false}>
      <QueryClientProvider client={queryClient}>
        <SettingsNavigationProvider>
          <AppShell>{children}</AppShell>
          <NotificationsLayer />
        </SettingsNavigationProvider>
      </QueryClientProvider>
    </SessionProvider>
  );
}

"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { fixNumberInputs } from "@/lib/number-inputs";
import { queryClient } from "@/lib/query-client";
import { SettingsNavigationProvider } from "./Settings/SettingsNavigation";
import { Sidebar } from "./Sidebar/Sidebar";
import { SidebarProvider } from "./Sidebar/SidebarContext";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationToastContainer } from "./Notification/NotificationToast";
import { useCurrentUser } from "@/lib/session";
import { SessionGate } from "./SessionGate";

function AppShell({ children }: { readonly children: React.ReactNode }) {
  const { data: user } = useCurrentUser();
  const showSidebar = Boolean(user && !user.mustChangePassword);

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full overflow-x-hidden">
        {showSidebar && <Sidebar />}
        <main
          className={`flex-1 min-w-0 overflow-x-hidden ${showSidebar ? "lg:ml-64" : ""}`}
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}

function NotificationsLayer() {
  const { data: admin } = useCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.mustChangePassword) return null;
  return <NotificationsLayerInner key={admin.id} adminId={admin.id} />;
}

function NotificationsLayerInner({ adminId }: { adminId: string }) {
  useNotifications(adminId);
  return <NotificationToastContainer adminId={adminId} />;
}

export function Providers({ children }: { readonly children: React.ReactNode }) {
  useEffect(fixNumberInputs, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SettingsNavigationProvider>
        <SessionGate>
          <AppShell>{children}</AppShell>
        </SessionGate>
        <NotificationsLayer />
      </SettingsNavigationProvider>
    </QueryClientProvider>
  );
}

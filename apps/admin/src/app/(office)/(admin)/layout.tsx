import { AdminHeader } from "@/components/shared/Header/Header";
import { OrderEntryWindows } from "@/components/shared/Order/OrderEntryWindows";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AdminHeader />
      {children}
      <OrderEntryWindows />
    </>
  );
}

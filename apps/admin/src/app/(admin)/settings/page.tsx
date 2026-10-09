import { SettingsView } from "@/components/shared/Settings/SettingsView";
import { ShopInfoForm } from "@/components/shared/Settings/ShopInfoForm";

export default function SettingsPage() {
  return (
    <main className="space-y-6 p-4 sm:p-8">
      <SettingsView />
      <div className="max-w-2xl">
        <ShopInfoForm />
      </div>
    </main>
  );
}

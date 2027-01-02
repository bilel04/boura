import { SettingsSkeleton } from "@/components/shared/Settings/SettingsSkeleton";

export default function SettingsLoading() {
  return (
    <main className="bg-herbier-canvas p-4 sm:p-6">
      <SettingsSkeleton />
    </main>
  );
}

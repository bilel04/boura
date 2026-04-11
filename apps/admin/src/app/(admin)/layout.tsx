import { Header } from "@/components/shared/Header/Header";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header
        title="Tableau de bord"
        subtitle="Bienvenue sur votre espace de gestion Boura"
      />
      {children}
    </>
  );
}

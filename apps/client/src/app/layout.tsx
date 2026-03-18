import { Footer } from "@/components/layout/footer"; // ← Ajoute
import { Header } from "@/components/layout/header";
import { QueryProvider } from "@/lib/providers/query-provider";
import "./globals.css";

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <QueryProvider>
          <Header />
          <main className="min-h-screen pt-20">{children}</main>
          <Footer />
        </QueryProvider>
      </body>
    </html>
  );
}

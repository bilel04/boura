export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="text-center">
        <h1 className="font-heading text-5xl font-bold text-primary">
          FleurArt
        </h1>
        <p className="mt-4 text-xl text-muted-foreground">
          Votre fleuriste en ligne en Tunisie
        </p>
        <p className="mt-8 text-sm text-muted-foreground">
          🚀 Frontend Next.js configuré avec succès !
        </p>
        <div className="mt-8 space-y-2">
          <p className="text-sm font-medium">✅ Tailwind CSS + Design System FleurArt</p>
          <p className="text-sm font-medium">✅ React Query configuré</p>
          <p className="text-sm font-medium">✅ Zustand stores (Auth + Cart)</p>
          <p className="text-sm font-medium">✅ API client Axios avec interceptors</p>
        </div>
      </div>
    </div>
  );
}
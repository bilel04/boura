import { ErrorState } from "@/components/errors/error-state";
import { Container } from "@/components/ui/container";
import { PageShell } from "@/components/ui/page-shell";

export default function BouquetNotFound() {
  return (
    <PageShell>
      <Container>
        <div className="pt-6 pb-16">
          <ErrorState
            title="Bouquet introuvable"
            message="Ce bouquet n'existe pas ou n'est plus proposé."
            showRetry={false}
          />
        </div>
      </Container>
    </PageShell>
  );
}

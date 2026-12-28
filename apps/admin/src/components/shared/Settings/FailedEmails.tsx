import { Button } from "@/components/ui/button";
import { useFailedJobs, useRetryJob } from "@/queries/jobs";
import { notificationTime } from "../Notification/notification-helpers";

/** Les e-mails abandonnés après plusieurs essais. */
export function FailedEmails() {
  const { data, isError, isPending, refetch } = useFailedJobs();
  const retry = useRetryJob();

  if (isPending) return <p role="status">Chargement des envois…</p>;

  return (
    <>
      {isError && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          Impossible de charger la liste des envois.
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void refetch()}>Réessayer</Button>
        </p>
      )}
      {retry.isError && (
        <p role="alert" className="text-sm text-destructive">
          La relance a échoué. Réessayez.
        </p>
      )}
      {data && !data.length && !isError && (
        <div className="space-y-1 py-10 text-center">
          <p className="font-medium">Tous les e-mails sont partis</p>
          <p className="text-sm text-muted-foreground">Les envois abandonnés apparaîtront ici.</p>
        </div>
      )}
      {data && data.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">Abandonnés après plusieurs essais</p>
          <ul className="divide-y">
            {data.map((job) => {
              const sending = retry.isPending && retry.variables === job.id;
              // « Confirmation · n° C12 » : le type d'e-mail d'abord
              const [kind, ...rest] = job.reference.split(" · ");
              return (
                <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="break-words">
                      <span className="font-bold">{kind}</span>{rest.length > 0 && ` · ${rest.join(" · ")}`}
                    </p>
                    <p className="break-words text-sm text-muted-foreground">
                      {notificationTime(job.failedAt)} · <span className="text-destructive">{job.lastError}</span>
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 rounded-full"
                    aria-label={`${sending ? "Envoi…" : "Relancer"} · ${job.reference}`}
                    disabled={sending}
                    onClick={() => retry.mutate(job.id)}
                  >
                    {sending ? "Envoi…" : "Relancer"}
                  </Button>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground">Si la relance échoue encore, appelez le client.</p>
        </>
      )}
    </>
  );
}

import { Button } from "@/components/ui/button";
import { useFailedJobs, useRetryJob } from "@/queries/jobs";
import { notificationTime } from "../Notification/notification-helpers";

/** Les e-mails abandonnés après plusieurs essais. Rien ne s'affiche s'il n'y en a pas. */
export function FailedEmails() {
  const { data, isError } = useFailedJobs();
  const retry = useRetryJob();

  if (!data?.length && !isError) return null;

  return (
    <section
      aria-labelledby="failed-emails"
      className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"
    >
      <div>
        <h2 id="failed-emails" className="font-heading text-xl text-primary">
          E-mails non envoyés
        </h2>
        <p className="text-sm text-muted-foreground">
          Abandonnés après plusieurs essais.
        </p>
      </div>
      {isError && (
        <p role="alert" className="text-sm text-destructive">
          Impossible de charger la liste des envois.
        </p>
      )}
      {retry.isError && (
        <p role="alert" className="text-sm text-destructive">
          La relance a échoué. Réessayez.
        </p>
      )}
      <ul className="divide-y">
        {data?.map((job) => (
          <li
            key={job.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="break-words font-medium">{job.reference}</p>
              <p className="break-words text-sm text-muted-foreground">
                {notificationTime(job.failedAt)} · {job.lastError}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              aria-label={`Relancer · ${job.reference}`}
              disabled={retry.isPending && retry.variables === job.id}
              onClick={() => retry.mutate(job.id)}
            >
              Relancer
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

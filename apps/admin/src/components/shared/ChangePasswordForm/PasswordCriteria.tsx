import { PASSWORD_RULES } from "@/schemas/auth.schema";
import { Circle, CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

const ANNOUNCE_DELAY_MS = 500;

/** Les règles qui se cochent ; l'API reste seule juge à l'envoi. */
export function PasswordCriteria({ id, current, value }: {
  readonly id: string;
  readonly current: string;
  readonly value: string;
}) {
  const criteria = [
    ...PASSWORD_RULES.map((rule) => ({ label: rule.label, met: rule.test(value) })),
    { label: "Différent de l’actuel", met: !!current && !!value && current !== value },
  ];
  const met = criteria.filter((criterion) => criterion.met).length;
  const summary = value ? `${met} critères sur ${criteria.length} remplis` : "";
  const [announced, setAnnounced] = useState("");

  // Une annonce par pause dans la frappe, et non par caractère
  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(summary), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [summary]);

  return (
    <>
      <ul id={id} className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {criteria.map((criterion) => {
          const Icon = criterion.met ? CircleCheck : Circle;
          return (
            <li key={criterion.label} className={`flex items-center gap-1.5 ${criterion.met ? "text-primary" : "text-muted-foreground"}`}>
              <Icon aria-hidden className="size-3.5 shrink-0" />
              {criterion.label}
              <span className="sr-only">{criterion.met ? " : rempli" : " : à faire"}</span>
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">{announced}</p>
    </>
  );
}

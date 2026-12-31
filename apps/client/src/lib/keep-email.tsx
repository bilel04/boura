import { Fragment } from "react";

/** « e-mail » ne se coupe pas en fin de ligne ; le texte reste le même. */
export function keepEmail(text: string) {
  return text.split(/(e-mails?)/).map((part, index) =>
    index % 2 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

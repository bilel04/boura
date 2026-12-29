/** Événement d'agenda de l'ouverture, au format iCalendar (RFC 5545). */
export function openingIcs({
  date,
  start,
  end,
  address,
  url,
  stamp,
}: {
  date: string;
  start: string;
  end: string;
  address: string;
  url: string;
  stamp: number;
}) {
  // Tunis est à UTC+1 toute l'année ; les heures sont écrites en UTC
  const utc = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const at = (time: string) => utc(Date.parse(`${date}T${time}:00+01:00`));
  const escape = (text: string) =>
    text.replace(/[\\;,]/g, (char) => `\\${char}`).replace(/\r?\n/g, "\\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Boura//boura.tn//FR",
    "BEGIN:VEVENT",
    "UID:ouverture-houmt-souk@boura.tn",
    `DTSTAMP:${utc(stamp)}`,
    `DTSTART:${at(start)}`,
    `DTEND:${at(end)}`,
    "SUMMARY:Ouverture de Boura Houmt Souk",
    `LOCATION:${escape(address)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}

// Une ligne ne dépasse pas 75 octets ; la suite commence par une espace
function fold(line: string) {
  const encoder = new TextEncoder();
  let folded = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      folded += "\r\n ";
      size = 1;
    }
    folded += char;
    size += bytes;
  }
  return folded;
}

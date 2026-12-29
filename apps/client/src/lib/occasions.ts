/** Page d'une occasion ; sans slug, la catégorie n'a pas d'adresse à elle. */
export const occasionHref = ({ slug }: { slug?: string }) =>
  slug ? `/occasions/${slug}` : "/bouquets";

/** « Mariage » → « Bouquets Mariage », sans répéter le mot si le nom le contient déjà. */
export const occasionTitle = (name: string) =>
  /bouquet|fleur/i.test(name) ? name : `Bouquets ${name}`;

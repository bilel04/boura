/** `<` échappé : un nom de bouquet ne doit pas pouvoir fermer la balise script. */
export const jsonLd = (data: object) => ({
  __html: JSON.stringify(data).replace(/</g, "\\u003c"),
});

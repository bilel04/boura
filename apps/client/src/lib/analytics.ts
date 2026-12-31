/** Mesure d'audience Google Analytics : chargée après accord, arrêtée au retrait. */

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

const setDisabled = (value: boolean) => {
  if (GA_ID) (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = value;
};

export function enableAnalytics() {
  if (!GA_ID) return;
  setDisabled(false);
  if (document.getElementById("ga-script")) return;

  const script = document.createElement("script");
  script.id = "ga-script";
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  script.async = true;
  document.head.appendChild(script);

  const inline = document.createElement("script");
  inline.id = "ga-inline";
  inline.text = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${GA_ID}');
  `;
  document.head.appendChild(inline);
}

/** L'indicateur d'abord : le script déjà chargé n'envoie plus rien. */
export function disableAnalytics() {
  setDisabled(true);

  // Les cookies `_ga` sont posés sur le domaine ou sur un parent
  const labels = window.location.hostname.split(".");
  const domains = ["", ...labels.slice(0, -1).map((_, index) => `; domain=.${labels.slice(index).join(".")}`)];
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (name !== "_ga" && !name.startsWith("_ga_")) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT${domain}`;
    }
  }
}

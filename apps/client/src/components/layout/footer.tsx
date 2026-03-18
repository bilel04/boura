import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t bg-muted/50">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <h3 className="font-heading text-lg font-semibold text-primary">
              FleurArt
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Votre fleuriste en ligne en Tunisie. Livraison de bouquets frais
              partout en Tunisie.
            </p>
          </div>

          <div>
            <h3 className="font-semibold">Liens rapides</h3>
            <ul className="mt-2 space-y-2 text-sm">
              <li>
                <Link
                  href="/bouquets"
                  className="text-muted-foreground hover:text-primary"
                >
                  Nos Bouquets
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-muted-foreground hover:text-primary"
                >
                  Contact
                </Link>
              </li>
              <li>
                <Link
                  href="/cgv"
                  className="text-muted-foreground hover:text-primary"
                >
                  CGV
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold">Contact</h3>
            <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
              <li>Email: contact@fleurart.tn</li>
              <li>Tél: +216 12 345 678</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t pt-8 text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} FleurArt. Tous droits réservés.</p>
        </div>
      </div>
    </footer>
  );
}
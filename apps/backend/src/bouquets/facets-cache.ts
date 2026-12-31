import { ServiceUnavailableException } from '@nestjs/common';

/**
 * Les facettes sont publiques et coûtent plusieurs requêtes. Deux protections : un
 * résultat est gardé quelques secondes (les demandes identiques le partagent, même en
 * cours de calcul), et peu de calculs tournent à la fois, pour laisser des connexions
 * au reste du site. En mémoire : l'API tourne sur une seule instance.
 */
export class FacetsCache<T> {
  private readonly entries = new Map<string, { expiresAt: number; value: Promise<T> }>();
  private readonly waiting: (() => void)[] = [];
  private running = 0;

  constructor(
    private readonly ttlMs = 30_000,
    private readonly maxEntries = 200,
    private readonly maxRunning = 3,
    private readonly maxWaiting = 50,
  ) {}

  get(key: string, load: () => Promise<T>): Promise<T> {
    const cached = this.entries.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    if (this.running >= this.maxRunning && this.waiting.length >= this.maxWaiting) {
      return Promise.reject(new ServiceUnavailableException('Trop de demandes, réessayez dans un instant.'));
    }

    const value = this.run(load);
    this.entries.delete(key);
    this.entries.set(key, { expiresAt: Date.now() + this.ttlMs, value });
    if (this.entries.size > this.maxEntries) this.evictOldest();
    // Un échec n'est pas gardé
    value.catch(() => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
    });
    return value;
  }

  // La Map garde l'ordre d'insertion : la première clé est la plus ancienne
  private evictOldest(): void {
    for (const oldest of this.entries.keys()) {
      this.entries.delete(oldest);
      return;
    }
  }

  private async run(load: () => Promise<T>): Promise<T> {
    // La place libérée passe directement au suivant : personne ne s'intercale
    if (this.running >= this.maxRunning) await new Promise<void>((resolve) => this.waiting.push(resolve));
    else this.running++;
    try {
      return await load();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
}

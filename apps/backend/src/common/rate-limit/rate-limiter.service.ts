import { Injectable } from '@nestjs/common';

export interface Limit {
  limit: number;
  windowSeconds: number;
}

/**
 * Compteurs à fenêtre fixe, en mémoire : l'API n'a qu'une instance, le décompte
 * est atomique et ne dépend d'aucun service. Il repart de zéro au redéploiement.
 * À partager (dans la base) le jour où une deuxième instance est ajoutée.
 */
@Injectable()
export class RateLimiterService {
  private readonly buckets = new Map<
    string,
    { count: number; resetAt: number }
  >();
  private nextSweep = 0;

  /** Compte une requête. Rend 0 si elle passe, sinon le délai d'attente en secondes. */
  consume(key: string, { limit, windowSeconds }: Limit): number {
    const now = Date.now();
    this.sweep(now);
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowSeconds * 1000 };
      this.buckets.set(key, bucket);
    }
    if (bucket.count >= limit) {
      return Math.ceil((bucket.resetAt - now) / 1000);
    }
    bucket.count += 1;
    return 0;
  }

  refund(key: string): void {
    const bucket = this.buckets.get(key);
    if (bucket && bucket.count > 0) bucket.count -= 1;
  }

  // Sans ce balayage, chaque adresse vue resterait en mémoire
  private sweep(now: number): void {
    if (now < this.nextSweep) return;
    this.nextSweep = now + 60_000;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}

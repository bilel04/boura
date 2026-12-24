import { describeFailure } from './migrate';

describe('message d’échec d’une migration', () => {
  it('ne recopie jamais le message d’une erreur de la base, qui peut citer un client', () => {
    const error = Object.assign(new Error('Key (email)=(cliente@example.test) already exists.'), {
      code: '23505', table: 'users', constraint: 'UQ_email', detail: 'cliente@example.test',
    });
    expect(describeFailure(error)).toBe('23505 users UQ_email');
  });

  it('ne cite pas l’hôte d’une connexion refusée', () => {
    const error = Object.assign(new Error('connect ECONNREFUSED db.exemple.test:5432'), { code: 'ECONNREFUSED' });
    expect(describeFailure(error)).toBe('ECONNREFUSED');
  });

  it('garde la première ligne des messages du dépôt', () => {
    expect(describeFailure(new Error('Créneaux en double à désactiver :\n  jour 1 : abc'))).toBe('Créneaux en double à désactiver :');
  });
});

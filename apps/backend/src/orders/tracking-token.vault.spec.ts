import { openToken, sealToken, tokenMatches, trackingKeyConfigured } from './tracking-token.vault';

const TOKEN = 'a1'.repeat(32);

describe('jeton de suivi chiffré', () => {
  const previous = process.env.TRACKING_TOKEN_KEY;
  const use = (value: string) => (process.env.TRACKING_TOKEN_KEY = value);
  afterEach(() => use(previous ?? ''));

  it('reste en clair sans clé', () => {
    use('');
    expect(trackingKeyConfigured()).toBe(false);
    expect(sealToken(TOKEN)).toBe(TOKEN);
    expect(openToken(TOKEN)).toBe(TOKEN);
  });

  it('se chiffre toujours de la même façon, et se relit', () => {
    use('0f'.repeat(32));
    const sealed = sealToken(TOKEN);
    expect(sealed).toMatch(/^enc1:/);
    expect(sealed).not.toContain(TOKEN);
    expect(sealToken(TOKEN)).toBe(sealed);
    expect(sealToken(sealed)).toBe(sealed);
    expect(openToken(sealed)).toBe(TOKEN);
  });

  it('ne se relit ni sans la clé, ni avec une autre, ni altéré', () => {
    use('0f'.repeat(32));
    const sealed = sealToken(TOKEN);
    use('');
    expect(() => openToken(sealed)).toThrow(/TRACKING_TOKEN_KEY/);
    use('1e'.repeat(32));
    expect(() => openToken(sealed)).toThrow();
    use('0f'.repeat(32));
    expect(() => openToken(`${sealed.slice(0, -2)}AA`)).toThrow();
  });

  it('refuse une clé mal formée sans la citer', () => {
    use('cle-trop-courte');
    expect(() => sealToken(TOKEN)).toThrow(/64 caractères/);
    expect(() => sealToken(TOKEN)).not.toThrow(/cle-trop-courte/);
  });

  it('compare le jeton présenté', () => {
    expect(tokenMatches(TOKEN, TOKEN)).toBe(true);
    for (const wrong of [undefined, '', 'x', `${TOKEN}x`, TOKEN.replace('a', 'b'), [TOKEN]]) {
      expect(tokenMatches(TOKEN, wrong)).toBe(false);
    }
  });
});

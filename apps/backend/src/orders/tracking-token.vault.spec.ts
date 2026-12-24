import { openToken, sealToken, tokenMatches } from './tracking-token.vault';

const TOKEN = 'a1'.repeat(32);

describe('jeton de suivi chiffré', () => {
  const previous = { key: process.env.TRACKING_TOKEN_KEY, encrypt: process.env.TRACKING_TOKEN_ENCRYPT };
  const use = (value: string, encrypt = value !== '') => {
    process.env.TRACKING_TOKEN_KEY = value;
    process.env.TRACKING_TOKEN_ENCRYPT = encrypt ? 'true' : '';
  };
  afterEach(() => {
    process.env.TRACKING_TOKEN_KEY = previous.key ?? '';
    process.env.TRACKING_TOKEN_ENCRYPT = previous.encrypt ?? '';
  });

  it('reste en clair sans clé', () => {
    use('');
    expect(sealToken(TOKEN)).toBe(TOKEN);
    expect(openToken(TOKEN)).toBe(TOKEN);
  });

  it('avec la clé seule, lit sans chiffrer', () => {
    use('0f'.repeat(32));
    const sealed = sealToken(TOKEN);
    use('0f'.repeat(32), false);
    expect(sealToken(TOKEN)).toBe(TOKEN);
    expect(openToken(sealed)).toBe(TOKEN);
  });

  it('ne chiffre pas sans clé, même demandé', () => {
    use('', true);
    expect(() => sealToken(TOKEN)).toThrow(/TRACKING_TOKEN_KEY/);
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

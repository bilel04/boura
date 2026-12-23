import type { Request } from 'express';
import { clientAddress } from './client-address';

const from = (ip: string) =>
  clientAddress({ ip, headers: {} } as unknown as Request, undefined).address;

describe('Adresse comptée par la limite de débit', () => {
  it('compte un même réseau IPv6 /64 comme un seul visiteur', () => {
    const first = from('2001:db8:1:2::1');
    expect(from('2001:0DB8:0001:0002:ffff:ffff:ffff:ffff')).toBe(first);
    expect(from('2001:db8:1:3::1')).not.toBe(first);
  });

  it('garde chaque adresse IPv4, même écrite au format IPv6', () => {
    expect(from('203.0.113.7')).toBe('203.0.113.7');
    expect(from('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(from('::ffff:cb00:7108')).toBe('203.0.113.8');
  });

  it('applique la même règle à l’adresse transmise par un serveur Next.js', () => {
    const request = {
      headers: { 'x-internal-secret': 's', 'x-client-ip': '2001:db8:1:2::9' },
    } as unknown as Request;
    expect(clientAddress(request, 's').address).toBe(from('2001:db8:1:2::1'));
  });
});

import { BadRequestException, type INestApplication, ParseEnumPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BucketType } from './dto/upload-file.dto';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

describe('suppression d’une photo', () => {
  const deleteFile = jest.fn().mockResolvedValue(undefined);
  const controller = new MediaController({ deleteFile } as unknown as MediaService);

  beforeEach(() => deleteFile.mockClear());

  it('transmet un chemin ordinaire', async () => {
    await controller.deleteFile(BucketType.BOUQUETS, ['bouquets', 'rose.png']);
    expect(deleteFile).toHaveBeenCalledWith(BucketType.BOUQUETS, 'bouquets/rose.png');
  });

  it.each([[['..', 'x']], [['a', '.']], [['']], [['a\\..\\b']]])('refuse le chemin %p', async (segments) => {
    await expect(async () => controller.deleteFile(BucketType.BOUQUETS, segments)).rejects.toThrow(BadRequestException);
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it('n’accepte que les buckets des photos', async () => {
    const pipe = new ParseEnumPipe(BucketType);
    await expect(pipe.transform('factures', { type: 'param' })).rejects.toThrow(BadRequestException);
  });
});

/** Par une vraie requête : le routeur décode les segments avant que le contrôle les voie. */
describe('suppression d’une photo, à travers le routeur', () => {
  const deleteFile = jest.fn().mockResolvedValue(undefined);
  let app: INestApplication;
  let port: number;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MediaController],
      providers: [{ provide: MediaService, useValue: { deleteFile } }],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    port = ((app.getHttpServer() as Server).address() as AddressInfo).port;
  });

  afterAll(() => app.close());
  beforeEach(() => deleteFile.mockClear());

  // `http.request` envoie le chemin tel quel, sans le normaliser comme le ferait `fetch`
  const remove = (path: string) =>
    new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port, method: 'DELETE', path: `/media/${path}` }, (response) => {
        response.resume();
        resolve(response.statusCode!);
      }).on('error', reject).end();
    });

  it.each([
    'bouquets/..%2Fsecret', 'bouquets/a/..%2F..%2Fb', 'bouquets/%2E%2E%2Fb', 'bouquets/..%5Cb',
    'bouquets/%2Fb', 'bouquets/a%2F%2Fb', 'bouquets/%2E%2E/b',
  ])('refuse %s', async (path) => {
    expect(await remove(path)).toBe(400);
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it('supprime toujours un fichier dans un dossier', async () => {
    expect(await remove('bouquets/bouquets/1-abc.png')).toBe(204);
    expect(deleteFile).toHaveBeenCalledWith(BucketType.BOUQUETS, 'bouquets/1-abc.png');
  });
});

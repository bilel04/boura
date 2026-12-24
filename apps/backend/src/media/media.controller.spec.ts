import { BadRequestException, ParseEnumPipe } from '@nestjs/common';
import { BucketType } from './dto/upload-file.dto';
import { MediaController } from './media.controller';
import type { MediaService } from './media.service';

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

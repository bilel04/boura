import { Controller, Get, INestApplication, Query } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { MediaController } from '../media/media.controller';
import { MediaService } from '../media/media.service';
import { setQueryParser } from './query-parser';

@Controller('echo')
class EchoController {
  @Get()
  echo(@Query() query: Record<string, unknown>) {
    return query;
  }
}

describe('Ce qu’Express 5 lit autrement', () => {
  const deleteFile = jest.fn();
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [EchoController, MediaController],
      providers: [{ provide: MediaService, useValue: { deleteFile } }],
    }).compile();
    const nest = module.createNestApplication<NestExpressApplication>();
    setQueryParser(nest);
    app = await nest.init();
  });

  afterAll(async () => app.close());

  it('lit `cle[]=` comme un tableau, comme l’envoient le site et l’admin', async () => {
    await request(app.getHttpServer())
      .get('/echo?colors[]=rouge&colors[]=blanc&priceRanges[]=30-60')
      .expect(200, { colors: ['rouge', 'blanc'], priceRanges: ['30-60'] });
  });

  it('supprime une photo rangée dans des sous-dossiers', async () => {
    await request(app.getHttpServer())
      .delete('/media/bouquets/bouquets/sous/a%20b.png')
      .expect(204);
    expect(deleteFile).toHaveBeenCalledWith('bouquets', 'bouquets/sous/a b.png');
  });
});

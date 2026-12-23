import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimit } from '../common/rate-limit/rate-limit';
import { DownloadExportDto, RequestExportDto } from './dto/gdpr-export.dto';
import { GdprService } from './gdpr.service';
import { ApiOkResponse } from '@nestjs/swagger';
import { SuccessMessageDto } from '../common/dto/common.response.dto';
import { GdprExportDto } from './dto/gdpr-export.response.dto';

@Controller('gdpr')
@RateLimit('gdpr')
export class GdprController {
  constructor(private readonly gdprService: GdprService) {}

  // Réponse identique que l'adresse soit connue ou non : ne révèle pas qui est client.
  @Public()
  @Post('export/request')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SuccessMessageDto })
  async requestExport(@Body() dto: RequestExportDto) {
    await this.gdprService.requestExport(dto.email.trim().toLowerCase());
    return {
      success: true,
      message:
        'Si des commandes sont associées à cette adresse, un e-mail contenant un lien de téléchargement vient de vous être envoyé.',
    };
  }

  @Public()
  @Post('export')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GdprExportDto })
  async exportData(@Body() dto: DownloadExportDto) {
    return this.gdprService.exportByToken(dto.token);
  }
}

import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimitGuard } from '../common/rate-limit.guard';
import { DownloadExportDto, RequestExportDto } from './dto/gdpr-export.dto';
import { GdprService } from './gdpr.service';

@Controller('gdpr')
@UseGuards(RateLimitGuard)
export class GdprController {
  constructor(private readonly gdprService: GdprService) {}

  // Réponse identique que l'adresse soit connue ou non : ne révèle pas qui est client.
  @Public()
  @Post('export/request')
  @HttpCode(HttpStatus.OK)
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
  async exportData(@Body() dto: DownloadExportDto) {
    return this.gdprService.exportByToken(dto.token);
  }
}

import { Body, Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { ContactDto } from './dto/contact.dto';
import { EmailService } from './email.service';
import { RateLimit } from '../common/rate-limit/rate-limit';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

@Controller('email')
export class EmailsPublicController {
  private readonly logger = new Logger(EmailsPublicController.name);

  constructor(private readonly emailService: EmailService) {}

  @Public()
  @Post()
  @RateLimit('contact')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Envoyer un message de contact',
    description:
      "Envoie un email à l'équipe FleurArt et une confirmation au client",
  })
  @ApiResponse({
    status: 200,
    description: 'Message envoyé avec succès',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Message envoyé avec succès' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Données invalides',
  })
  @ApiResponse({
    status: 500,
    description: 'Erreur serveur',
  })
  async sendContactEmail(@Body() dto: ContactDto) {
    await this.emailService.sendContactEmail(dto);
    this.emailService.sendContactConfirmation(dto).catch((err: unknown) => {
      this.logger.error('Failed to send confirmation email', err);
    });

    return {
      success: true,
      message:
        'Votre message a été envoyé avec succès. Nous vous répondrons dans les plus brefs délais.',
    };
  }
}

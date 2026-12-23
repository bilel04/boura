import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { ContactDto } from './dto/contact.dto';
import { ContactService } from './contact.service';
import { RateLimit } from '../common/rate-limit/rate-limit';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SuccessMessageDto } from '../common/dto/common.response.dto';

@Controller('email')
export class EmailsPublicController {
  constructor(private readonly contactService: ContactService) {}

  @Public()
  @Post()
  @RateLimit('contact')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Envoyer un message de contact',
    description:
      "Enregistre le message ; l'e-mail à la boutique et l'accusé de réception suivent",
  })
  @ApiResponse({
    status: 200,
    description: 'Message reçu',
    type: SuccessMessageDto,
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
    await this.contactService.receive(dto);

    return {
      success: true,
      message: 'Votre message a été reçu. Nous vous répondrons dans les plus brefs délais.',
    };
  }
}

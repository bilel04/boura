import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Req,
  Res,
  UnauthorizedException,
  ForbiddenException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../common/rate-limit/rate-limit';
import { LoginThrottleService } from './login-throttle.service';
import { AuthService } from './auth.service';
import { ConfigService } from '@nestjs/config';
import { clearSessionCookie, originAllowed, setSessionCookie } from './session-cookie';
import type { AuthenticatedRequest } from './guards/session.guard';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { AllowPendingPassword } from './decorators/allow-pending-password.decorator';
import { AnyAuthenticated } from './decorators/any-authenticated.decorator';
import { ApiOkResponse } from '@nestjs/swagger';
import { MessageDto } from '../common/dto/common.response.dto';
import { UserDto } from '../users/dto/user.response.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly loginThrottle: LoginThrottleService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('login')
  @RateLimit(false) // compté par LoginThrottleService, sur les échecs seulement
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthResponseDto })
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    // Un autre site ne doit pas pouvoir ouvrir une session dans ce navigateur
    const { origin } = req.headers;
    if (origin && !originAllowed(origin, true, this.config.get('FRONTEND_ADMIN_URL'))) {
      throw new ForbiddenException('Origine refusée');
    }
    const release = this.loginThrottle.reserve(req, res, loginDto.email);
    try {
      const { token, ...session } = await this.authService.login(loginDto);
      release();
      setSessionCookie(res, token);
      return session;
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) release();
      throw error;
    }
  }

  @Get('me')
  @AnyAuthenticated()
  @AllowPendingPassword()
  @ApiOkResponse({ type: UserDto })
  async getMe(@CurrentUser() user: User): Promise<User> {
    return this.authService.getMe(user.id);
  }

  @Post('logout')
  @AnyAuthenticated()
  @AllowPendingPassword()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageDto> {
    await this.authService.closeSession(req.sessionId!);
    clearSessionCookie(res);
    return { message: 'Déconnecté' };
  }

  @Patch('change-password')
  @AnyAuthenticated()
  @AllowPendingPassword()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageDto> {
    // Toutes les sessions sont fermées : celle en cours repart avec un nouvel identifiant
    setSessionCookie(res, await this.authService.changePassword(user.id, dto));
    return { message: 'Mot de passe mis à jour avec succès' };
  }
}

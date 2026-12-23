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
import type { AuthenticatedRequest } from './guards/jwt-auth.guard';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LogoutDto } from './dto/logout.dto';
import { AuthResponseDto, RefreshResponseDto } from './dto/auth-response.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { AnyAuthenticated } from './decorators/any-authenticated.decorator';
import { ApiOkResponse } from '@nestjs/swagger';
import { MessageDto } from '../common/dto/common.response.dto';
import { UserDto } from '../users/dto/user.response.dto';
import { ChangePasswordResponseDto } from './dto/auth-response.dto';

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
      const session = await this.authService.login(loginDto);
      release();
      setSessionCookie(res, await this.authService.openSession(session.user.id));
      return session;
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) release();
      throw error;
    }
  }

  @Public()
  @Post('refresh')
  @RateLimit('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RefreshResponseDto })
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
  ): Promise<RefreshResponseDto> {
    return this.authService.refreshToken(refreshTokenDto.refreshToken);
  }

  @Get('me')
  @AnyAuthenticated()
  @ApiOkResponse({ type: UserDto })
  async getMe(@CurrentUser() user: User): Promise<User> {
    return this.authService.getMe(user.id);
  }

  @Post('logout')
  @AnyAuthenticated()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async logout(
    @CurrentUser() user: User,
    @Req() req: AuthenticatedRequest,
    @Body() dto: LogoutDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    if (req.sessionId) {
      await this.authService.closeSession(req.sessionId);
      clearSessionCookie(res);
    }
    const token = req.headers['authorization']?.split(' ')[1];
    if (token) {
      await this.authService.logout(user.id, token, dto.refreshToken);
    }
    return { message: 'Logged out successfully' };
  }

  @Patch('change-password')
  @AnyAuthenticated()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ChangePasswordResponseDto })
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RefreshResponseDto & { message: string }> {
    const tokens = await this.authService.changePassword(user.id, dto);
    // Toutes les sessions sont fermées : celle en cours repart avec un nouvel identifiant
    setSessionCookie(res, await this.authService.openSession(user.id));
    return { message: 'Mot de passe mis à jour avec succès', ...tokens };
  }
}

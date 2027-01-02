import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { OrderingDisabledException } from './ordering-enabled.guard';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId = randomUUID();
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Une erreur interne est survenue';
    let error = 'Internal Server Error';
    let code: string | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else {
        const fields = body as { message?: string | string[]; error?: string; code?: string };
        code = fields.code;
        message = fields.message || message;
        error = fields.error || error;
      }
    } else if (isInvalidInput(exception)) {
      // Identifiant, nombre, date ou texte que PostgreSQL ne peut pas lire
      status = HttpStatus.BAD_REQUEST;
      message = 'Valeur invalide dans la requête';
      error = 'Bad Request';
    }

    // Jamais le corps ni les paramètres : mots de passe, jetons, e-mails
    const path = request.originalUrl.split('?')[0];
    const line = `${request.method} ${path} - Status: ${status} - id: ${requestId}`;
    if (status >= 500) {
      // La cause complète est journalisée, jamais renvoyée au visiteur
      this.logger.error(line, describe(exception));
    } else {
      // La cause d'une valeur refusée reste lisible : elle peut venir d'un bogue
      this.logger.warn(isInvalidInput(exception) ? `${line}\n${describe(exception)}` : line);
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.path,
      requestId,
      method: request.method,
      message:
        status >= 500 && !(exception instanceof OrderingDisabledException)
          ? ['Une erreur interne est survenue']
          : [message].flat(),
      error,
      ...(code && { code }),
    });
  }
}

/** Codes PostgreSQL d'une valeur refusée : format, date, nombre trop grand, encodage, contrainte de montant ou de stock. */
const INVALID_INPUT = new Set(['22P02', '22007', '22008', '22003', '22021', '23514']);

function isInvalidInput(exception: unknown): boolean {
  const code = (exception as { driverError?: { code?: string } } | null)?.driverError?.code;
  return !!code && INVALID_INPUT.has(code);
}

function describe(exception: unknown): string {
  if (!(exception instanceof Error)) return String(exception);
  const stack = exception.stack ?? `${exception.name}: ${exception.message}`;
  return exception.cause
    ? `${stack}\nCaused by: ${describe(exception.cause)}`
    : stack;
}

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    const requestId = randomUUID();
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Une erreur interne est survenue';
    let error = 'Internal Server Error';
    let details: any = null;

    // Si c'est une HttpException NestJS
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        message = (exceptionResponse as any).message || message;
        error = (exceptionResponse as any).error || error;
        details = (exceptionResponse as any).details || null;
      }
    }
    // Si c'est une erreur native
    else if (exception instanceof Error) {
      // Logger l'erreur complète en développement
      if (process.env.NODE_ENV === 'development') {
        this.logger.error(exception.stack);
        details = {
          stack: exception.stack,
        };
      }
    }

    // Logger l'erreur
    this.logger.error(
      `${request.method} ${request.path} - Status: ${status} - id: ${requestId}`,
    );

    // Réponse structurée
    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.path,
      requestId,
      method: request.method,
      message: status >= 500 ? ['Une erreur interne est survenue'] : Array.isArray(message) ? message : [message],
      error,
      ...(details && process.env.NODE_ENV === 'development' && { details }),
    };

    response.status(status).json(errorResponse);
  }
}
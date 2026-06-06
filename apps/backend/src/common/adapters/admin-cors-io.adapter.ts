import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';

export class AdminCorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly allowedOrigins: string | string[],
  ) {
    super(app);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override createIOServer(port: number, options: any = {}): any {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.allowedOrigins, credentials: true },
    });
  }
}

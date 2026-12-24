import { BadRequestException, type PipeTransform } from '@nestjs/common';

export class DatePipe implements PipeTransform<string, string> {
  constructor(private readonly pattern: RegExp) {}

  transform(value: string): string {
    if (!this.pattern.test(value)) throw new BadRequestException('Date attendue au format AAAA-MM-JJ');
    return value;
  }
}

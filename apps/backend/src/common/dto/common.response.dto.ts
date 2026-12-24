export class MessageDto {
  message!: string;
}

export class SuccessMessageDto {
  success!: boolean;
  message!: string;
}

export class PaginationDto {
  page!: number;
  limit!: number;
  total!: number;
  totalPages!: number;
  hasMore!: boolean;
}

export class HealthDto {
  status!: 'ok';
}

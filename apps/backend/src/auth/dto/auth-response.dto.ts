import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../../users/entities/user.entity';

export class AuthUserDto {
  id!: string;
  email!: string;
  name!: string;

  @ApiProperty({ enum: Role, enumName: 'Role' })
  role!: Role;

  mustChangePassword!: boolean;
}

export class AuthResponseDto {
  user!: AuthUserDto;
}

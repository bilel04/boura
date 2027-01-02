import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from './entities/user.entity';
import { User } from './entities/user.entity';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { MessageDto } from '../common/dto/common.response.dto';
import { CreatedUserDto, UserDto } from './dto/user.response.dto';

@Controller('admin/users')
@Roles(Role.ADMIN) // Toutes les routes réservées aux ADMIN
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOkResponse({ type: [UserDto] })
  async findAll(): Promise<User[]> {
    return this.usersService.findAll();
  }

  @Get(':id')
  @ApiOkResponse({ type: UserDto })
  async findOne(@Param('id') id: string): Promise<User> {
    return this.usersService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: CreatedUserDto })
  async create(
    @Body() createUserDto: CreateUserDto,
    @CurrentUser() actor: User,
  ): Promise<User & { accessEmailSent: boolean }> {
    return this.usersService.create(createUserDto, actor.id);
  }

  @Patch(':id')
  @ApiOkResponse({ type: UserDto })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() actor: User,
  ): Promise<User> {
    return this.usersService.update(id, updateUserDto, actor.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async remove(@Param('id') id: string, @CurrentUser() actor: User): Promise<{ message: string }> {
    return this.usersService.remove(id, actor.id);
  }
}
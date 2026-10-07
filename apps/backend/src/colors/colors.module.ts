import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Color } from './entities/color.entity';
import { ColorsService } from './colors.service';
import { ColorsAdminController, ColorsPublicController } from './colors.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Color])],
  controllers: [ColorsPublicController, ColorsAdminController],
  providers: [ColorsService],
  exports: [TypeOrmModule, ColorsService],
})
export class ColorsModule {}

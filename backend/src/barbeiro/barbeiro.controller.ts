import { UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Body, Controller, Delete, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { BarberAuthGuard } from '../auth/guards/barber-auth.guard.js';
import type { Request } from 'express';
import { BarbeiroService } from './barbeiro.service.js';
import { CreateBarbeiroDto, UpdateBarbeiroDto } from './dto/barbeiro.dto.js';

@Controller('barbearias/:barbeariaId/barbeiros')
export class BarbeiroController {
  constructor(private readonly service: BarbeiroService) {}

  @Post(':id/foto')
  @UseGuards(BarberAuthGuard)
  @UseInterceptors(FileInterceptor('foto',{storage:memoryStorage(),limits:{fileSize:5*1024*1024}}))
  upload(@Param('barbeariaId') shop:string,@Param('id') id:string,@Req() req:Request,@UploadedFile() file:Express.Multer.File) {
    return this.service.uploadFoto(shop,id,(req.user as {id:string}).id,file);
  }
  @Get()
  findAll(@Param('barbeariaId') barbeariaId: string) {
    return this.service.findByBarbearia(barbeariaId);
  }

  @Post()
  @UseGuards(BarberAuthGuard)
  create(@Param('barbeariaId') barbeariaId: string, @Req() req: Request, @Body() dto: CreateBarbeiroDto) {
    return this.service.create(barbeariaId, (req.user as { id: string }).id, dto);
  }

  @Put(':id')
  @UseGuards(BarberAuthGuard)
  update(@Param('id') id: string, @Req() req: Request, @Body() dto: UpdateBarbeiroDto) {
    return this.service.update(id, (req.user as { id: string }).id, dto);
  }

  @Delete(':id')
  @UseGuards(BarberAuthGuard)
  remove(@Param('id') id: string, @Req() req: Request) {
    return this.service.remove(id, (req.user as { id: string }).id);
  }
}

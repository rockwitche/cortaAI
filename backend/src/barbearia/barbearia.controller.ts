import { UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { BarberAuthGuard } from '../auth/guards/barber-auth.guard.js';
import type { Request } from 'express';
import { BarbeariaService } from './barbearia.service.js';
import { CreateBarbeariaDto, UpdateBarbeariaDto } from './dto/barbearia.dto.js';

@Controller('barbearias')
export class BarbeariaController {
  constructor(private readonly service: BarbeariaService) {}

  @Post(':id/fotos')
  @UseGuards(BarberAuthGuard)
  @UseInterceptors(FilesInterceptor('fotos',10,{storage:memoryStorage(),limits:{fileSize:5*1024*1024,files:10}}))
  upload(@Param('id') id:string,@Req() req:Request,@UploadedFiles() files:Express.Multer.File[]) {
    return this.service.uploadFotos(id,(req.user as {id:string}).id,files);
  }
  @Delete(':id/fotos')
  @UseGuards(BarberAuthGuard)
  deleteFoto(@Param('id') id:string,@Req() req:Request,@Body('fotoUrl') url:string) {
    return this.service.deleteFoto(id,(req.user as {id:string}).id,url);
  }
  @Get()
  findAll(@Query('estado') estado?: string, @Query('cidade') cidade?: string, @Query('busca') busca?: string) {
    return this.service.findAll(estado, cidade, busca);
  }

  @Get('owner/me')
  @UseGuards(BarberAuthGuard)
  minhas(@Req() req: Request) {
    return this.service.findAllByOwner((req.user as { id: string }).id);
  }

  @Get(':slugOuId')
  findOne(@Param('slugOuId') slugOuId: string) {
    return this.service.findBySlugOuId(slugOuId);
  }

  @Post()
  @UseGuards(BarberAuthGuard)
  create(@Req() req: Request, @Body() dto: CreateBarbeariaDto) {
    return this.service.create((req.user as { id: string }).id, dto);
  }

  @Put(':id')
  @UseGuards(BarberAuthGuard)
  update(@Req() req: Request, @Param('id') id: string, @Body() dto: UpdateBarbeariaDto) {
    return this.service.update(id, (req.user as { id: string }).id, dto);
  }

  @Delete(':id')
  @UseGuards(BarberAuthGuard)
  remove(@Req() req: Request, @Param('id') id: string) {
    return this.service.remove(id, (req.user as { id: string }).id);
  }
}

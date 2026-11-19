import { saveImage, removeImage } from '../media/images';
import { BadRequestException } from '@nestjs/common';
import { withPlan, quota, feature } from '../plano/plan-access';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBarbeariaDto, UpdateBarbeariaDto } from './dto/barbearia.dto.js';

@Injectable()
export class BarbeariaService {
  constructor(private readonly prisma: PrismaService) {}

  async uploadFotos(id:string,ownerId:string,files:Express.Multer.File[]) {
    if(!files?.length) throw new BadRequestException('Selecione uma imagem.');
    const saved:string[]=[];
    try {
      return await withPlan(this.prisma,ownerId,async(tx)=>{
        const shop=await tx.barbearia.findUnique({where:{id}});
        if(!shop || shop.ownerId!==ownerId) throw new ForbiddenException('Sem permissao.');
        const existing=[...new Set([shop.foto,...shop.fotos].filter(Boolean))] as string[];
        if(existing.length+files.length>10) throw new BadRequestException('Limite de 10 fotos por barbearia.');
        for(const file of files) saved.push(await saveImage(file));
        const all=[...existing,...saved];
        const barbearia=await tx.barbearia.update({where:{id},data:{foto:all[0],fotos:all.slice(1)}});
        return {barbearia};
      });
    }catch(e){await Promise.all(saved.map(removeImage));throw e;}
  }
  async deleteFoto(id:string,ownerId:string,url:string) {
    const result=await withPlan(this.prisma,ownerId,async(tx)=>{
      const shop=await tx.barbearia.findUnique({where:{id}});
      if(!shop || shop.ownerId!==ownerId)throw new ForbiddenException('Sem permissao.');
      const all=[...new Set([shop.foto,...shop.fotos].filter(Boolean))] as string[];
      if(!all.includes(url))throw new BadRequestException('Foto nao encontrada.');
      const keep=all.filter(x=>x!==url);
      return {barbearia:await tx.barbearia.update({where:{id},data:{foto:keep[0]||null,fotos:keep.slice(1)}})};
    });
    await removeImage(url);return result;
  }
  private normalizarSlug(nome: string): string {
    return nome
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  private async gerarSlugUnico(
    nome: string,
    ignorarId?: string,
  ): Promise<string> {
    const base = this.normalizarSlug(nome) || 'barbearia';
    let candidato = base;
    let sufixo = 2;

    while (true) {
      const existente = await this.prisma.barbearia.findUnique({
        where: { slug: candidato },
      });
      if (!existente || existente.id === ignorarId) return candidato;
      candidato = `${base}-${sufixo++}`;
    }
  }

  private dadosNormalizados<T extends CreateBarbeariaDto | UpdateBarbeariaDto>(
    dto: T,
  ): T {
    return {
      ...dto,
      nome: dto.nome?.trim(),
      endereco: dto.endereco?.trim(),
      cidade: dto.cidade?.trim(),
      estado: dto.estado?.trim().toUpperCase(),
      descricao: dto.descricao?.trim(),
      pontoReferencia: dto.pontoReferencia?.trim(),
      telefone: dto.telefone?.trim(),
      whatsapp: dto.whatsapp?.trim(),
    };
  }

  async create(ownerId: string, dto: CreateBarbeariaDto) {
    return withPlan(this.prisma, ownerId, async (tx, plan) => {
      quota(
        await tx.barbearia.count({ where: { ownerId } }),
        plan.maxBarbearias,
        'barbearias',
      );
      if (dto.lembreteAtivo) await feature(tx, ownerId, 'lembretes');
      const dados = this.dadosNormalizados(dto);
      const slug = await this.gerarSlugUnico(dados.nome);
      const barbearia = await tx.barbearia.create({
        data: { ...dados, slug, ownerId },
      });
      return { message: 'Barbearia criada com sucesso.', barbearia };
    });
  }

  async findAll(estado?: string, cidade?: string, busca?: string) {
    const termo = busca?.trim();
    return this.prisma.barbearia.findMany({
      where: {
        ativa: true,
        ...(estado?.trim()
          ? { estado: { equals: estado.trim(), mode: 'insensitive' } }
          : {}),
        ...(cidade?.trim()
          ? { cidade: { equals: cidade.trim(), mode: 'insensitive' } }
          : {}),
        ...(termo ? { nome: { contains: termo, mode: 'insensitive' } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAllByOwner(ownerId: string) {
    return this.prisma.barbearia.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findBySlugOuId(slugOuId: string) {
    const incluir = {
      barbeiros: {
        include: {
          horarios: { orderBy: { diaSemana: 'asc' as const } },
          servicos: { where: { ativo: true } },
        },
        orderBy: { createdAt: 'asc' as const },
      },
      servicos: {
        where: { ativo: true },
        orderBy: { createdAt: 'asc' as const },
      },
    };
    const porSlug = await this.prisma.barbearia.findUnique({
      where: { slug: slugOuId },
      include: incluir,
    });
    const barbearia =
      porSlug ??
      (await this.prisma.barbearia.findUnique({
        where: { id: slugOuId },
        include: incluir,
      }));
    if (!barbearia) throw new NotFoundException('Barbearia não encontrada.');
    return barbearia;
  }

  async update(id: string, ownerId: string, dto: UpdateBarbeariaDto) {
    if (dto.lembreteAtivo) await feature(this.prisma, ownerId, 'lembretes');
    await this.verificarPropriedade(id, ownerId);
    const dados = this.dadosNormalizados(dto);
    const barbearia = await this.prisma.barbearia.update({
      where: { id },
      data: {
        ...dados,
        ...(dados.nome
          ? { slug: await this.gerarSlugUnico(dados.nome, id) }
          : {}),
      },
    });
    return { message: 'Barbearia atualizada com sucesso.', barbearia };
  }

  async remove(id: string, ownerId: string) {
    await this.verificarPropriedade(id, ownerId);
    await this.prisma.barbearia.delete({ where: { id } });
    return { message: 'Barbearia excluída com sucesso.' };
  }

  async verificarPropriedade(id: string, ownerId: string) {
    const barbearia = await this.prisma.barbearia.findUnique({ where: { id } });
    if (!barbearia) throw new NotFoundException('Barbearia não encontrada.');
    if (barbearia.ownerId !== ownerId)
      throw new ForbiddenException('Sem permissão para esta barbearia.');
    return barbearia;
  }
}

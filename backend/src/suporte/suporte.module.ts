import { Module, Controller, Post, Body, Req, UseGuards, ServiceUnavailableException } from '@nestjs/common';
import { IsIn, IsString, MinLength, MaxLength } from 'class-validator';
import { AuthModule } from '../auth/auth.module';
import { BarberAuthGuard } from '../auth/guards/barber-auth.guard';
import { EmailService } from '../auth/email.service';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
class RelatoDto {
  @IsIn(['BUG', 'SUGESTAO']) tipo!: string;
  @IsString() @MinLength(3) @MaxLength(120) assunto!: string;
  @IsString() @MinLength(10) @MaxLength(5000) mensagem!: string;
}
@Controller('suporte')
@UseGuards(BarberAuthGuard)
export class SuporteController {
  constructor(private email: EmailService, private config: ConfigService, private prisma: PrismaService) {}
  @Post()
  async enviar(@Req() req: { user: { id: string } }, @Body() dto: RelatoDto) {
    const destino = this.config.get<string>('SUPPORT_EMAIL');
    if (!destino) throw new ServiceUnavailableException('Suporte ainda nao configurado. Tente mais tarde.');
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: req.user.id } });
    const enviado = await this.email.sendEmail({ to: destino,
      subject: `[CortaAi ${dto.tipo}] ${dto.assunto.replace(/[\r\n]/g, ' ')}`,
      text: `Nome: ${user.nome}\nE-mail: ${user.email}\nUsuario: ${user.id}\n\n${dto.mensagem}` });
    if (!enviado) throw new ServiceUnavailableException('Nao foi possivel enviar. Tente novamente mais tarde.');
    return { message: 'Relato enviado ao suporte.' };
  }
}
@Module({ imports: [AuthModule], controllers: [SuporteController], providers: [EmailService] })
export class SuporteModule {}

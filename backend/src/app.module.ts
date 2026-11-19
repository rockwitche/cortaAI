import { SuporteModule } from './suporte/suporte.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UserModule } from './user/user.module.js';
import { BarbeariaModule } from './barbearia/barbearia.module.js';
import { BarbeiroModule } from './barbeiro/barbeiro.module.js';
import { ServicoModule } from './servico/servico.module.js';
import { MapaModule } from './mapa/mapa.module.js';
import { HorarioModule } from './horario/horario.module.js';
import { AgendamentoModule } from './agendamento/agendamento.module.js';
import { PagamentoModule } from './pagamento/pagamento.module.js';

@Module({
  imports: [
    // Carrega variÃ¡veis de ambiente globalmente
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    // MÃ³dulo Prisma global (jÃ¡ @Global, mas registramos aqui por clareza)
    PrismaModule,
    // MÃ³dulo de autenticaÃ§Ã£o (registro, login, verificaÃ§Ã£o de e-mail, OAuth)
    AuthModule,
    // MÃ³dulo de usuÃ¡rio (perfil, avatar, exclusÃ£o de conta)
    UserModule,
    BarbeariaModule,
    BarbeiroModule,
    ServicoModule,
    MapaModule,
    HorarioModule,
    AgendamentoModule,
    PagamentoModule,
    SuporteModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

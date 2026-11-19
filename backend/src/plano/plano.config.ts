export const PLANO_LIMITES = {
  BASICO: {
    maxAgendamentosMes: 30,
    maxBarbearias: 1,
    maxBarbeiros: 2,
    maxServicos: 3,
    clientes: false,
    fotos: false,
    lembretes: false,
    relatorios: false,
  },
  PROFISSIONAL: {
    maxBarbearias: 3,
    maxBarbeiros: 5,
    maxServicos: 10,
    clientes: true,
    fotos: true,
    lembretes: true,
    relatorios: false,
    maxAgendamentosMes: -1,
  },
  PREMIUM: {
    maxBarbearias: -1,
    maxBarbeiros: -1,
    maxServicos: -1,
    clientes: true,
    fotos: true,
    lembretes: true,
    relatorios: true,
    maxAgendamentosMes: -1,
  },
} as const;

export type PlanoType = keyof typeof PLANO_LIMITES;

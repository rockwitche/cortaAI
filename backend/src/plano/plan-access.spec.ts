import { vi } from 'vitest';
import { limits, feature, quota } from './plan-access';
import { BarbeiroService } from '../barbeiro/barbeiro.service';
import { BarbeariaService } from '../barbearia/barbearia.service';
import { ServicoService } from '../servico/servico.service';
describe('Barreiras dos planos', () => {
  for (const plano of ['BASICO', 'PROFISSIONAL', 'PREMIUM']) {
    it(`aplica limites de criacao para ${plano}`, async () => {
      const user = { plano };
      const tx: any = {
        user: { findUnique: async () => user },
        $queryRaw: vi.fn(async () => []),
      };
      const plan = await limits(tx, 'owner');
      for (const [resource, max, Service, args] of [
        [
          'barbearia',
          plan.maxBarbearias,
          BarbeariaService,
          ['owner', { nome: 'Loja' }],
        ],
        [
          'barbeiro',
          plan.maxBarbeiros,
          BarbeiroService,
          ['shop', 'owner', { nome: 'Pessoa' }],
        ],
        [
          'servico',
          plan.maxServicos,
          ServicoService,
          ['shop', 'owner', { nome: 'Corte' }],
        ],
      ] as const) {
        if (max === -1) {
          expect(() => quota(10000, max, resource)).not.toThrow();
          continue;
        }
        tx[resource] = { count: vi.fn(async () => max), create: vi.fn() };
        const db: any = { ...tx, $transaction: async (fn: any) => fn(tx) };
        db.barbearia = { ...db.barbearia, findUnique: async () => ({ ownerId: 'owner' }) };
        const service: any = new Service(db);
        await expect(service.create(...args)).rejects.toThrow('Limite');
        expect(tx[resource].create).not.toHaveBeenCalled();
        expect(tx.$queryRaw).toHaveBeenCalled();
      }
    });
  }
  it('nega recursos pagos apos vencimento sem depender da tarefa diaria', async () => {
    const db: any = {
      user: {
        findUnique: async () => ({
          plano: 'PREMIUM',
          planoExpiraEm: new Date(0),
        }),
      },
    };
    expect((await limits(db, 'u')).maxAgendamentosMes).toBe(30);
    for (const name of ['clientes', 'fotos', 'lembretes'] as const)
      await expect(feature(db, 'u', name)).rejects.toThrow();
  });
  it('permite beneficios do Profissional e reserva receita ao Premium', async () => {
    const db: any = {
      user: { findUnique: async () => ({ plano: 'PROFISSIONAL' }) },
    };
    expect((await limits(db, 'u')).relatorios).toBe(false);
    expect((await limits(db, 'u')).maxAgendamentosMes).toBe(-1);
    for (const name of ['clientes', 'fotos', 'lembretes'] as const)
      await expect(feature(db, 'u', name)).resolves.toBeUndefined();
  });
});

import { vi, type Mock } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
vi.mock('mercadopago', () => ({
  MercadoPagoConfig: vi.fn(),
  PreApproval: vi.fn(),
  Invoice: vi.fn(),
  Payment: vi.fn(),
  WebhookSignatureValidator: { validate: vi.fn() },
  InvalidWebhookSignatureError: class InvalidWebhookSignatureError extends Error {},
}));
import {
  PreApproval,
  Invoice,
  Payment,
  WebhookSignatureValidator,
  InvalidWebhookSignatureError,
} from 'mercadopago';
import { PagamentoService } from './pagamento.service';

function fixture(extra: Record<string, string> = {}) {
  const config = {
    get: (key: string) =>
      ({
        MERCADO_PAGO_ACCESS_TOKEN: 'test-secret',
        MERCADO_PAGO_PUBLIC_KEY: 'public-key',
        MERCADO_PAGO_WEBHOOK_SECRET: 'signing-secret',
        BACKEND_URL: 'https://backend.example',
        ...extra,
      })[key],
  } as unknown as ConfigService;
  const pre = {
    create: vi.fn(async () => ({ id: 'sub1', status: 'authorized' })),
    get: vi.fn(),
    update: vi.fn(async () => ({})),
  };
  const invoice = { get: vi.fn() },
    payment = { get: vi.fn() };
  (PreApproval as unknown as Mock).mockImplementation(function () { return pre; });
  (Invoice as unknown as Mock).mockImplementation(function () { return invoice; });
  (Payment as unknown as Mock).mockImplementation(function () { return payment; });
  (WebhookSignatureValidator.validate as Mock).mockReset();
  const prisma: any = {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(async () => []),
      update: vi.fn(),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
  };
  return {
    service: new PagamentoService(config, prisma),
    prisma,
    pre,
    invoice,
    payment,
  };
}
const signature = {
  xSignature: 'ts=123,v1=test',
  xRequestId: 'request',
  dataId: 'invoice1',
};
function approved(f: ReturnType<typeof fixture>) {
  f.invoice.get.mockResolvedValue({
    payment: { id: 'pay1', status: 'approved' },
    preapproval_id: 'sub1',
    transaction_amount: 59.9,
    currency_id: 'BRL',
    debit_date: '2026-09-17T10:00:00Z',
  });
  f.pre.get.mockResolvedValue({
    id: 'sub1',
    status: 'authorized',
    external_reference: 'user1',
    reason: 'Plano PREMIUM',
  });
  f.payment.get.mockResolvedValue({
    id: 'pay1',
    status: 'approved',
    currency_id: 'BRL',
    transaction_amount: 59.9,
  });
}
describe('Payment security', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-09-17T12:00:00Z') });
  });
  afterEach(() => vi.useRealTimers());
  it('exposes only the public key', () =>
    expect(fixture().service.obterConfiguracaoPublica()).toEqual({
      publicKey: 'public-key',
    }));
  it('uses the configured test buyer only when test mode is enabled', async () => {
    for (const enabled of ['true', 'false']) {
      const f = fixture({ MERCADO_PAGO_TEST_MODE: enabled,
        MERCADO_PAGO_TEST_PAYER_EMAIL: 'test_user_123@testuser.com', NODE_ENV: 'development' });
      f.prisma.user.findUnique.mockResolvedValue({ email: 'real@example.com',
        subscriptionId: null, subscriptionStatus: null });
      await f.service.criarAssinatura('user1', { plano: 'PREMIUM', card_token_id: 'token' });
      expect(f.pre.create).toHaveBeenCalledWith(expect.objectContaining({
        body: expect.objectContaining({ payer_email: enabled === 'true'
          ? 'test_user_123@testuser.com' : 'real@example.com' }),
      }));
      expect(f.prisma.user.update.mock.calls[0][0].data).not.toHaveProperty('email');
    }
  });
  it('blocks test mode in production and invalid test buyers before locking or charging', async () => {
    for (const config of [
      { NODE_ENV: 'production', MERCADO_PAGO_TEST_PAYER_EMAIL: 'test_user_123@testuser.com' },
      { NODE_ENV: 'development', MERCADO_PAGO_TEST_PAYER_EMAIL: 'real@example.com' },
      { NODE_ENV: 'development', MERCADO_PAGO_TEST_PAYER_EMAIL: '' },
    ]) {
      const f = fixture({ ...config, MERCADO_PAGO_TEST_MODE: 'true' });
      f.prisma.user.findUnique.mockResolvedValue({ email: 'real@example.com' });
      await expect(f.service.criarAssinatura('user1', {
        plano: 'PREMIUM', card_token_id: 'token',
      })).rejects.toThrow('comprador de teste inválida');
      expect(f.pre.create).not.toHaveBeenCalled();
      expect(f.prisma.user.updateMany).not.toHaveBeenCalled();
    }
  });
  it('explains mixed test/live accounts and releases the rejected attempt without activating a plan', async () => {
    const f = fixture();
    f.prisma.user.findUnique.mockResolvedValue({
      id: 'user1', email: 'payer@example.com', subscriptionId: null, subscriptionStatus: null,
    });
    f.pre.create.mockRejectedValue(Object.assign(
      new Error('Both payer and collector must be real or test users'), { status: 400 },
    ));
    await expect(f.service.criarAssinatura('user1', {
      plano: 'PROFISSIONAL', card_token_id: 'token',
    })).rejects.toThrow('mistura de contas reais e de teste');
    expect(f.prisma.user.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'user1', subscriptionStatus: 'creating' },
      data: { subscriptionStatus: null },
    });
    expect(f.prisma.user.update).not.toHaveBeenCalled();
  });
  it('rejects unconfigured and invalid plans before contacting the provider', async () => {
    const f = fixture();
    await expect(
      f.service.criarAssinatura('user1', {
        plano: 'invented',
        card_token_id: 'token',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(f.pre.create).not.toHaveBeenCalled();
    expect(() =>
      fixture({
        MERCADO_PAGO_PUBLIC_KEY: '',
      }).service.obterConfiguracaoPublica(),
    ).toThrow();
  });
  it('atomically locks subscription creation and keeps authorized purchases pending until paid', async () => {
    const f = fixture();
    f.prisma.user.findUnique.mockResolvedValue({
      email: 'payer@example.com',
      subscriptionId: null,
      subscriptionStatus: null,
    });
    const result = await f.service.criarAssinatura('user1', {
      plano: 'PREMIUM',
      card_token_id: 'token',
    });
    expect(result.status).toBe('pending');
    expect(f.pre.create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          payer_email: 'payer@example.com',
          auto_recurring: {
            frequency: 1,
            frequency_type: 'months',
            transaction_amount: 59.9,
            currency_id: 'BRL',
          },
        }),
        requestOptions: expect.objectContaining({
          idempotencyKey: expect.any(String),
        }),
      }),
    );
    expect(f.prisma.user.update.mock.calls[0][0].data).not.toHaveProperty(
      'plano',
    );
    f.prisma.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      f.service.criarAssinatura('user1', {
        plano: 'PREMIUM',
        card_token_id: 'token2',
      }),
    ).rejects.toThrow();
    expect(f.pre.create).toHaveBeenCalledTimes(1);
  });
  it('does not unlock an uncertain payment timeout and accidentally bill again', async () => {
    const f = fixture();
    f.prisma.user.findUnique.mockResolvedValue({
      email: 'payer@example.com',
      subscriptionId: null,
      subscriptionStatus: null,
    });
    f.pre.create.mockRejectedValue(new Error('timeout'));
    await expect(
      f.service.criarAssinatura('user1', {
        plano: 'PREMIUM',
        card_token_id: 'token',
      }),
    ).rejects.toThrow();
    expect(f.prisma.user.updateMany).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid webhook signatures before API calls', async () => {
    const f = fixture();
    (WebhookSignatureValidator.validate as Mock).mockImplementation(() => {
      throw new (InvalidWebhookSignatureError as any)();
    });
    await expect(
      f.service.processarWebhook(
        { type: 'subscription_authorized_payment' },
        signature,
      ),
    ).rejects.toThrow();
    expect(f.invoice.get).not.toHaveBeenCalled();
    await expect(
      fixture({ MERCADO_PAGO_WEBHOOK_SECRET: '' }).service.processarWebhook(
        {},
        signature,
      ),
    ).rejects.toThrow();
  });
  it('requires approved charges with matching amount, currency and current subscription', async () => {
    const f = fixture();
    approved(f);
    await f.service.processarWebhook(
      { type: 'subscription_authorized_payment' },
      signature,
    );
    expect(f.prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'user1',
          subscriptionId: 'sub1',
          AND: expect.any(Array),
        }),
        data: expect.objectContaining({
          plano: 'PREMIUM',
          latestPaymentId: 'pay1',
          planoExpiraEm: new Date('2026-10-17T10:00:00Z'),
        }),
      }),
    );
    f.prisma.user.updateMany.mockClear();
    f.invoice.get.mockResolvedValue({
      payment: { id: 'pay1', status: 'approved' },
      preapproval_id: 'sub1',
      transaction_amount: 0,
      currency_id: 'BRL',
    });
    await expect(
      f.service.processarWebhook(
        { type: 'subscription_authorized_payment' },
        signature,
      ),
    ).rejects.toThrow();
    expect(f.prisma.user.updateMany).not.toHaveBeenCalled();
  });
  it('does not resurrect a refunded charge through invoice replay', async () => {
    const f = fixture();
    approved(f);
    f.payment.get.mockResolvedValue({ status: 'refunded' });
    await f.service.processarWebhook(
      { type: 'subscription_authorized_payment' },
      signature,
    );
    expect(f.prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('accepts decimal-string amounts returned by the invoice API', async () => {
    const f = fixture();
    approved(f);
    f.invoice.get.mockResolvedValue({
      payment: { id: 'pay1', status: 'approved' },
      preapproval_id: 'sub1',
      transaction_amount: '59.90',
      currency_id: 'BRL',
      debit_date: '2026-09-17T10:00:00Z',
    });
    await f.service.processarWebhook(
      { type: 'subscription_authorized_payment' },
      signature,
    );
    expect(f.prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ plano: 'PREMIUM' }),
      }),
    );
  });
  it('ignores stale preapproval events from a previous subscription', async () => {
    const f = fixture();
    f.pre.get.mockResolvedValue({
      id: 'old',
      external_reference: 'user1',
      status: 'cancelled',
    });
    f.prisma.user.findUnique.mockResolvedValue({ subscriptionId: 'current' });
    await f.service.processarWebhook(
      { type: 'subscription_preapproval' },
      signature,
    );
    expect(f.prisma.user.update).not.toHaveBeenCalled();
  });
  it('preserves the original paid expiration when cancellation is repeated', async () => {
    const f = fixture(),
      expiration = new Date('2026-09-01T10:00:00Z');
    f.prisma.user.findUnique.mockResolvedValue({
      subscriptionId: 'sub1',
      plano: 'PREMIUM',
      planoExpiraEm: expiration,
    });
    await f.service.cancelarAssinatura('user1');
    await f.service.cancelarAssinatura('user1');
    expect(
      f.prisma.user.update.mock.calls.every(
        (c) => !('planoExpiraEm' in c[0].data),
      ),
    ).toBe(true);
  });
  it('revokes the latest charge on refund notifications without touching other payments', async () => {
    const f = fixture();
    f.payment.get.mockResolvedValue({ id: 'pay1', status: 'charged_back' });
    await f.service.processarWebhook(
      { type: 'payment' },
      { ...signature, dataId: 'pay1' },
    );
    expect(f.prisma.user.updateMany).toHaveBeenCalledWith({
      where: { latestPaymentId: 'pay1' },
      data: { plano: 'BASICO', planoExpiraEm: expect.any(Date) },
    });
  });
  it('expires authorized subscriptions too and never overwrites a concurrent renewal', async () => {
    const f = fixture();
    f.prisma.user.findMany.mockResolvedValue([{ id: 'user1' }]);
    await f.service.verificarPlanosExpirados();
    expect(f.prisma.user.findMany.mock.calls[0][0].where).not.toHaveProperty(
      'subscriptionStatus',
    );
    expect(f.prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'user1', planoExpiraEm: { lte: expect.any(Date) } },
      data: { plano: 'BASICO' },
    });
  });

  it('rechecks expiration when a status request races with renewal', async () => {
    const f = fixture();
    f.prisma.user.findUnique.mockResolvedValue({
      plano: 'PREMIUM',
      planoExpiraEm: new Date('2026-09-01'),
      subscriptionId: 'sub1',
    });
    f.prisma.user.findUniqueOrThrow = vi.fn(async () => ({
      plano: 'PREMIUM',
      planoExpiraEm: new Date('2026-10-17'),
      subscriptionId: 'sub1',
      subscriptionStatus: 'authorized',
    }));
    f.prisma.user.updateMany.mockResolvedValue({ count: 0 });
    expect((await f.service.consultarAssinatura('user1')).plano).toBe(
      'PREMIUM',
    );
    expect(f.prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'user1', planoExpiraEm: { lte: expect.any(Date) } },
      data: { plano: 'BASICO' },
    });
  });
});

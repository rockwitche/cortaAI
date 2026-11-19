import { vi, type Mock } from 'vitest';
import { createHmac } from 'crypto';
import { WebhookSignatureValidator } from 'mercadopago';

describe('Mercado Pago real HMAC validator', () => {
  const secret = 'test-only-webhook-key';
  const ts = Math.floor(Date.now() / 1000).toString();
  const hash = createHmac('sha256', secret)
    .update(`id:123;request-id:request;ts:${ts};`)
    .digest('hex');
  const options = {
    secret,
    dataId: '123',
    xRequestId: 'request',
    xSignature: `ts=${ts},v1=${hash}`,
    toleranceSeconds: 300,
    now: () => Number(ts) * 1000,
  };
  it('accepts an authentic fresh event', () =>
    expect(() => WebhookSignatureValidator.validate(options)).not.toThrow());
  it('rejects tampered ids, request ids and hashes', () => {
    for (const overrides of [
      { dataId: '456' },
      { xRequestId: 'forged' },
      { xSignature: `ts=${ts},v1=${'0'.repeat(64)}` },
    ]) {
      expect(() =>
        WebhookSignatureValidator.validate({ ...options, ...overrides }),
      ).toThrow();
    }
  });
  it('rejects replay beyond the allowed time window', () => {
    expect(() =>
      WebhookSignatureValidator.validate({
        ...options,
        now: () => (Number(ts) + 301) * 1000,
      }),
    ).toThrow();
  });
});

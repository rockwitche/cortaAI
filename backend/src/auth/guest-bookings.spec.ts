import { guestReceipts, saveGuestReceipt } from './guest-bookings';

describe('Guest booking receipts', () => {
  const key = 'barberbook:guest-receipts';
  afterEach(() => sessionStorage.removeItem(key));
  it('keeps receipts separate from phone numbers and ignores malformed stored entries', () => {
    sessionStorage.setItem(key, JSON.stringify({ fake: 'invalid' }));
    expect(guestReceipts()).toEqual({});
    const id = '00000000-0000-4000-8000-000000000001';
    saveGuestReceipt(id, 'a'.repeat(64));
    expect(guestReceipts()[id]).toBe('a'.repeat(64));
  });
});

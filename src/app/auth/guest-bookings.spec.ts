import {
  clearGuestReceipt,
  getGuestReceipt,
  getLastGuestPhone,
  GUEST_BOOKINGS_STORAGE_KEY,
  guestReceipts,
  LAST_PHONE_STORAGE_KEY,
  maskPhone,
  saveGuestReceipt,
  saveLastGuestPhone,
} from './guest-bookings';

describe('Guest booking receipts', () => {
  afterEach(() => {
    localStorage.removeItem(GUEST_BOOKINGS_STORAGE_KEY);
    localStorage.removeItem(LAST_PHONE_STORAGE_KEY);
  });

  it('salva, recupera e remove comprovantes sem quebrar com dados inválidos', () => {
    localStorage.setItem(GUEST_BOOKINGS_STORAGE_KEY, '{invalido');
    expect(guestReceipts()).toEqual([]);

    const id = '00000000-0000-4000-8000-000000000001';
    const token = 'a'.repeat(64);
    saveGuestReceipt(id, token);

    expect(guestReceipts()).toEqual([token]);
    expect(getGuestReceipt(id)).toBe(token);

    clearGuestReceipt(id);
    expect(getGuestReceipt(id)).toBeNull();
    expect(guestReceipts()).toEqual([]);
  });

  it('formata e persiste o último telefone consultado', () => {
    expect(maskPhone('11999998888')).toBe('(11) 99999-8888');
    saveLastGuestPhone('(11) 99999-8888');
    expect(getLastGuestPhone()).toBe('(11) 99999-8888');
  });
});


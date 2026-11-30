export const GUEST_BOOKINGS_STORAGE_KEY = 'cortaai:guest-receipts';
export const LAST_PHONE_STORAGE_KEY = 'barberbook:last-phone';

interface GuestReceipt {
  agendamentoId: string;
  guestAccessToken: string;
  savedAt: number;
}

function readGuestReceipts(): GuestReceipt[] {
  if (typeof localStorage === 'undefined') return [];

  try {
    const raw = localStorage.getItem(GUEST_BOOKINGS_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as GuestReceipt[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function guestReceipts(): string[] {
  return readGuestReceipts().map((receipt) => receipt.guestAccessToken);
}

export function saveGuestReceipt(agendamentoId: string, guestAccessToken: string): void {
  if (!agendamentoId || !guestAccessToken || typeof localStorage === 'undefined') return;

  const receipts = readGuestReceipts().filter((receipt) => receipt.agendamentoId !== agendamentoId);
  receipts.push({
    agendamentoId,
    guestAccessToken,
    savedAt: Date.now(),
  });

  localStorage.setItem(GUEST_BOOKINGS_STORAGE_KEY, JSON.stringify(receipts));
}

export function getGuestReceipt(agendamentoId: string): string | null {
  const receipt = readGuestReceipts().find((item) => item.agendamentoId === agendamentoId);
  return receipt?.guestAccessToken ?? null;
}

export function clearGuestReceipt(agendamentoId: string): void {
  if (typeof localStorage === 'undefined') return;

  const receipts = readGuestReceipts().filter((item) => item.agendamentoId !== agendamentoId);
  localStorage.setItem(GUEST_BOOKINGS_STORAGE_KEY, JSON.stringify(receipts));
}

export function maskPhone(value: string): string {
  const digits = (value || '').replace(/\D/g, '').slice(0, 11);

  if (digits.length > 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length > 2) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length > 0) {
    return `(${digits}`;
  }
  return '';
}

export function saveLastGuestPhone(value: string): void {
  if (typeof localStorage === 'undefined') return;

  const digits = (value || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    localStorage.setItem(LAST_PHONE_STORAGE_KEY, digits);
  }
}

export function getLastGuestPhone(): string {
  if (typeof localStorage === 'undefined') return '';

  const saved = localStorage.getItem(LAST_PHONE_STORAGE_KEY) || '';
  return maskPhone(saved);
}

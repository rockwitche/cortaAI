// Guest receipts are bearer credentials scoped to a single booking. Keep them
// out of URLs, analytics and persistent storage on shared devices.
const KEY = 'barberbook:guest-receipts';
export function guestReceipts(): Record<string, string> {
  try {
    const data = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    return Object.fromEntries(
      Object.entries(data).filter(
        ([id, token]) =>
          /^[a-f0-9-]{36}$/.test(id) && typeof token === 'string' && /^[a-f0-9]{64}$/.test(token),
      ) as [string, string][],
    );
  } catch {
    return {};
  }
}
export function saveGuestReceipt(id: string, token: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...guestReceipts(), [id]: token }));
  } catch {
    /* Storage may be disabled. */
  }
}

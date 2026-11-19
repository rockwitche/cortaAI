import { InjectionToken } from '@angular/core';

export const PRODUCTION_API_BASE = 'https://barberbook-awgp.onrender.com/api';

export function resolveApiBase(hostname: string): string {
  const usesLocalProxy = hostname === 'localhost' || hostname === '127.0.0.1' ||
    hostname.endsWith('.ngrok-free.dev') || hostname.endsWith('.ngrok.io') ||
    hostname.endsWith('.ngrok-free.app');
  return usesLocalProxy ? '/api' : PRODUCTION_API_BASE;
}

export const API_BASE = new InjectionToken<string>('API_BASE', {
  providedIn: 'root',
  factory: () => resolveApiBase(typeof window === 'undefined' ? '' : window.location.hostname),
});

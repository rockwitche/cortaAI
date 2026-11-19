import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_BASE, PRODUCTION_API_BASE, resolveApiBase } from './api-base';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('API pelo ngrok', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('usa o proxy para localhost e ngrok, preservando o backend de produção', () => {
    for (const host of ['localhost', '127.0.0.1', 'apply-skincare-dubiously.ngrok-free.dev',
      'test.ngrok.io', 'test.ngrok-free.app']) {
      expect(resolveApiBase(host)).toBe('/api');
    }
    expect(resolveApiBase('cortaai.pages.dev')).toBe(PRODUCTION_API_BASE);
    expect(resolveApiBase('test.ngrok-free.dev.example.com')).toBe(PRODUCTION_API_BASE);
  });

  for (const hostname of ['apply-skincare-dubiously.ngrok-free.dev', 'cortaai.pages.dev']) {
    it(`mantém autenticação e pagamentos no mesmo backend em ${hostname}`, () => {
      localStorage.clear();
      sessionStorage.clear();
      const base = resolveApiBase(hostname);
      TestBed.configureTestingModule({ providers: [
        provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(), { provide: API_BASE, useValue: base },
      ] });
      const http = TestBed.inject(HttpTestingController);
      TestBed.inject(AuthService).login('test@example.invalid', 'test-password')
        .subscribe();
      const login = http.expectOne(`${base}/auth/login`);
      expect(login.request.withCredentials).toBeTrue();
      login.flush({});
      TestBed.inject(HttpClient).get('/api/pagamento/config').subscribe();
      const config = http.expectOne(`${base}/pagamento/config`);
      expect(config.request.withCredentials).toBeTrue();
      config.flush({ publicKey: 'test-key' });
      http.verify();
    });
  }
});

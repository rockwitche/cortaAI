import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import {
  GUEST_BOOKINGS_STORAGE_KEY,
  LAST_PHONE_STORAGE_KEY,
  saveGuestReceipt,
} from '../../auth/guest-bookings';
import { MeusAgendamentosComponent } from './meus-agendamentos';

describe('Meus agendamentos', () => {
  afterEach(() => {
    localStorage.removeItem(GUEST_BOOKINGS_STORAGE_KEY);
    localStorage.removeItem(LAST_PHONE_STORAGE_KEY);
  });

  it('consulta a sessão atual e exibe os dados da reserva', () => {
    TestBed.configureTestingModule({
      imports: [MeusAgendamentosComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: () => true } },
      ],
    });

    const fixture = TestBed.createComponent(MeusAgendamentosComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/agendamentos/meus').flush([
      {
        id: 'booking',
        data: '2030-01-07',
        horario: '10:30',
        status: 'PENDENTE',
        barbearia: { nome: 'Barbearia Teste', endereco: 'Rua A' },
        barbeiro: { nome: 'Carlos' },
        servico: { nome: 'Corte', duracao: 30, preco: 25 },
      },
    ]);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Barbearia Teste');
    expect(fixture.nativeElement.textContent).toContain('07/01/2030 às 10:30');
    expect(fixture.nativeElement.textContent).toContain('Pendente');
    http.verify();
  });

  it('consulta e cancela agendamento sem login usando telefone e comprovante', () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const token = 'a'.repeat(64);
    saveGuestReceipt(id, token);

    TestBed.configureTestingModule({
      imports: [MeusAgendamentosComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: () => false } },
        { provide: ActivatedRoute, useValue: { queryParams: of({ telefone: '11999998888' }) } },
      ],
    });

    const fixture = TestBed.createComponent(MeusAgendamentosComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const consultaReq = http.expectOne('/api/agendamentos/consultar');
    expect(consultaReq.request.body).toEqual({
      telefone: '11999998888',
      comprovantes: [token],
    });
    consultaReq.flush([
      {
        id,
        data: '2030-01-07',
        horario: '10:30',
        status: 'PENDENTE',
        barbearia: { nome: 'Barbearia Convidado', endereco: 'Rua B' },
        barbeiro: { nome: 'Marcos' },
        servico: { nome: 'Barba', duracao: 25, preco: 30 },
      },
    ]);

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Barbearia Convidado');

    fixture.componentInstance.pedirConfirmacaoCancelamento(id);
    fixture.componentInstance.confirmarCancelamento(fixture.componentInstance.agendamentos[0]);

    const cancelReq = http.expectOne(`/api/agendamentos/${id}/cancelar-telefone`);
    expect(cancelReq.request.body).toEqual({
      telefone: '11999998888',
      comprovante: token,
    });
    cancelReq.flush({ message: 'Agendamento cancelado.' });

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cancelado');
    http.verify();
  });

  it('exibe formulário de consulta por telefone para visitante sem query param', () => {
    TestBed.configureTestingModule({
      imports: [MeusAgendamentosComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: () => false } },
      ],
    });

    const fixture = TestBed.createComponent(MeusAgendamentosComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Consulte seu agendamento pelo telefone');
    http.verify();
  });
});

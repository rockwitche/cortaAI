import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { getAuthRequestErrorMessage } from '../../auth/auth-request-error';
import {
  getGuestReceipt,
  getLastGuestPhone,
  guestReceipts,
  maskPhone,
  saveLastGuestPhone,
} from '../../auth/guest-bookings';

interface Agendamento {
  id: string;
  data: string;
  horario: string;
  status: string;
  barbearia: { nome: string; endereco: string };
  barbeiro: { nome: string };
  servico: { nome: string; preco: number; duracao: number };
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './meus-agendamentos.html',
  styleUrl: './meus-agendamentos.scss',
})
export class MeusAgendamentosComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);

  agendamentos: Agendamento[] = [];
  carregando = false;
  erro = '';
  usuarioLogado = false;

  modoConvidado = false;
  precisaConsultarTelefone = false;
  telefoneConvidado = '';
  erroConsultaTelefone = '';

  confirmandoCancelamentoId = '';
  cancelandoId = '';
  erroCancelamento = '';

  ngOnInit() {
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.usuarioLogado = this.authService.isLoggedIn();
      const telefone = (params['telefone'] as string | undefined)?.trim();

      if (telefone) {
        this.modoConvidado = true;
        this.precisaConsultarTelefone = false;
        this.telefoneConvidado = maskPhone(telefone);
        saveLastGuestPhone(telefone);
        this.carregarPorTelefone(telefone);
        return;
      }

      if (this.usuarioLogado) {
        this.modoConvidado = false;
        this.precisaConsultarTelefone = false;
        this.carregar();
        return;
      }

      this.modoConvidado = true;
      this.precisaConsultarTelefone = true;
      this.telefoneConvidado = getLastGuestPhone();
    });
  }

  carregar() {
    if (this.modoConvidado) {
      this.carregarPorTelefone(this.telefoneConvidado);
      return;
    }
    if (this.carregando) return;
    this.carregando = true;
    this.erro = '';
    this.http
      .get<Agendamento[]>('/api/agendamentos/meus')
      .pipe(timeout(30_000), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dados) => {
          this.agendamentos = dados;
          this.carregando = false;
        },
        error: (err) => {
          this.carregando = false;
          this.erro =
            err.status === 401
              ? 'Sua sessão expirou. Entre novamente para consultar seus agendamentos.'
              : getAuthRequestErrorMessage(
                  err,
                  'Não foi possível consultar seus agendamentos.',
                  'A consulta demorou demais. Tente novamente.',
                );
        },
      });
  }

  carregarPorTelefone(telefone: string) {
    const digits = (telefone || '').replace(/\D/g, '');
    if (digits.length < 10) {
      this.precisaConsultarTelefone = true;
      this.erroConsultaTelefone = 'Digite um telefone válido com DDD.';
      return;
    }
    if (this.carregando) return;

    this.carregando = true;
    this.erro = '';
    this.erroConsultaTelefone = '';

    this.http
      .post<Agendamento[]>('/api/agendamentos/consultar', {
        telefone: digits,
        comprovantes: guestReceipts(),
      })
      .pipe(timeout(30_000), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dados) => {
          this.agendamentos = dados;
          this.carregando = false;
        },
        error: (err) => {
          this.carregando = false;
          this.erro = getAuthRequestErrorMessage(
            err,
            'Não foi possível consultar os agendamentos deste telefone.',
            'A consulta demorou demais. Tente novamente.',
          );
        },
      });
  }

  aoDigitarTelefone(event: Event) {
    const input = event.target as HTMLInputElement;
    const mascarado = maskPhone(input.value);
    this.telefoneConvidado = mascarado;
    input.value = mascarado;
    saveLastGuestPhone(mascarado);
  }

  consultarPorTelefone() {
    const digits = (this.telefoneConvidado || '').replace(/\D/g, '');
    if (digits.length < 10) {
      this.erroConsultaTelefone = 'Digite um telefone válido com DDD.';
      return;
    }

    this.telefoneConvidado = maskPhone(digits);
    saveLastGuestPhone(digits);
    this.modoConvidado = true;
    this.precisaConsultarTelefone = false;
    this.carregarPorTelefone(digits);
  }

  trocarTelefone() {
    this.precisaConsultarTelefone = true;
    this.agendamentos = [];
    this.erro = '';
    this.erroConsultaTelefone = '';
    this.erroCancelamento = '';
    this.confirmandoCancelamentoId = '';
  }

  podeCancelar(agendamento: Agendamento): boolean {
    if (agendamento.status !== 'PENDENTE' && agendamento.status !== 'CONFIRMADO') {
      return false;
    }
    return !this.modoConvidado || Boolean(getGuestReceipt(agendamento.id));
  }

  pedirConfirmacaoCancelamento(id: string) {
    if (this.cancelandoId) return;
    this.erroCancelamento = '';
    this.confirmandoCancelamentoId = id;
  }

  cancelarConfirmacao() {
    if (this.cancelandoId) return;
    this.confirmandoCancelamentoId = '';
    this.erroCancelamento = '';
  }

  confirmarCancelamento(agendamento: Agendamento) {
    if (this.cancelandoId) return;
    this.cancelandoId = agendamento.id;
    this.erroCancelamento = '';

    const req$ = this.modoConvidado
      ? this.http.put<{ message: string }>(`/api/agendamentos/${agendamento.id}/cancelar-telefone`, {
          telefone: this.telefoneConvidado.replace(/\D/g, ''),
          comprovante: getGuestReceipt(agendamento.id),
        })
      : this.http.put<{ message: string }>(`/api/agendamentos/${agendamento.id}/cancelar`, {});

    req$.pipe(timeout(30_000), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        agendamento.status = 'CANCELADO';
        this.cancelandoId = '';
        this.confirmandoCancelamentoId = '';
      },
      error: (err) => {
        this.cancelandoId = '';
        this.erroCancelamento = getAuthRequestErrorMessage(
          err,
          'Não foi possível cancelar este agendamento.',
          'O servidor demorou para responder. Tente novamente.',
        );
      },
    });
  }

  formatarData(data: string) {
    return data.slice(0, 10).split('-').reverse().join('/');
  }

  statusLabel(status: string) {
    return (
      ({
        PENDENTE: 'Pendente',
        CONFIRMADO: 'Confirmado',
        CANCELADO: 'Cancelado',
        CONCLUIDO: 'Concluído',
      } as Record<string, string>)[status] || status
    );
  }
}

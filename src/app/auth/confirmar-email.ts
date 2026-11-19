import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputOtpModule } from 'primeng/inputotp';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from './auth.service';
import { getAuthRequestErrorMessage } from './auth-request-error';

/** Confirma o cadastro dentro do formulário, sem acrescentar outra página. */
@Component({
  selector: 'app-confirmar-email',
  standalone: true,
  imports: [FormsModule, RouterLink, InputOtpModule],
  template: `
    <form (ngSubmit)="confirmar()">
      <div class="icone"><i class="fa-regular fa-envelope" aria-hidden="true"></i></div>
      <h2>Confira seu e-mail</h2>
      <p>Digite o código de 6 dígitos enviado para <strong>{{ email }}</strong>.</p>
      @if (aviso) { <p class="aviso" role="status">{{ aviso }}</p> }
      <div class="codigo" role="group" aria-labelledby="codigo-label">
        <span id="codigo-label" class="codigo-label">Código de verificação</span>
        <p-inputotp name="codigo" [(ngModel)]="codigo" [length]="6" [integerOnly]="true" [disabled]="ocupado" />
      </div>
      <p class="validade"><i class="fa-regular fa-clock" aria-hidden="true"></i> O código é válido por 5 minutos após a emissão.</p>
      @if (erro) { <p role="alert">{{ erro }}</p> }
      @if (mensagem) { <p role="status">{{ mensagem }}</p> }
      <div class="reenvio">Não recebeu o código?
        <button type="button" class="reenviar" [disabled]="ocupado" (click)="reenviar()">Reenviar</button>
      </div>
      <button class="confirmar" type="submit" [disabled]="ocupado || !codigoValido">
        {{ ocupado ? 'Aguarde...' : 'Confirmar e entrar' }}
      </button>
      <a routerLink="/login">Voltar ao login</a>
    </form>
  `,
  styles: `
    :host { display:block; }
    form { max-width:420px; margin:0 auto; display:flex; flex-direction:column; gap:18px; color:var(--app-text, #071522); }
    h2 { margin:0; font-size:1.5rem; letter-spacing:-.4px; }
    p { margin:0; line-height:1.6; overflow-wrap:anywhere; }
    .icone { display:grid; place-items:center; width:52px; height:52px; border-radius:14px; background:#edf2f7; color:#071522; font-size:1.4rem; }
    .codigo { margin-top:10px; }
    .codigo-label { display:block; margin-bottom:12px; font-size:.8rem; font-weight:600; }
    :host ::ng-deep .p-inputotp { display:flex; gap:8px; }
    :host ::ng-deep .p-inputotp-input { width:calc((100% - 40px) / 6); min-width:0; height:54px; border:1px solid var(--app-border, #cbd5e1); border-radius:8px; background:var(--app-surface, #fff); color:var(--app-text, #071522); text-align:center; font-size:1.5rem; font-weight:700; padding:0; }
    :host ::ng-deep .p-inputotp-input:focus { outline:2px solid #e6a619; outline-offset:2px; }
    .validade { font-size:.8rem; opacity:.8; }
    .reenvio { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:.9rem; margin-top:8px; }
    button { font:inherit; cursor:pointer; }
    .reenviar { background:transparent; color:inherit; font-weight:700; border:0; padding:8px; text-decoration:underline; }
    .confirmar { min-height:48px; border-radius:10px; border:0; background:#071522; color:white; padding:12px; font-weight:600; }
    button:disabled { cursor:not-allowed; opacity:.5; }
    a { text-align:center; color:inherit; font-size:.85rem; }
    [role='alert'] { color:#dc2626; }
    button:focus-visible,a:focus-visible { outline:2px solid #e6a619; outline-offset:3px; }
  `,
})
export class ConfirmarEmailComponent {
  @Input({ required: true }) email = '';
  @Input() aviso = '';
  codigo = '';
  erro = '';
  mensagem = '';
  ocupado = false;
  private auth = inject(AuthService);
  private router = inject(Router);

  get codigoValido() {
    return /^\d{6}$/.test(this.codigo);
  }

  confirmar() {
    if (this.ocupado || !this.codigoValido) return;
    const token = this.auth.getPendingVerificationToken();
    if (!token) {
      this.erro = 'Sua confirmação expirou. Faça login para receber um novo código.';
      return;
    }
    this.ocupado = true;
    this.erro = '';
    this.auth
      .verifyEmail(this.email, this.codigo, token)
      .pipe(finalize(() => (this.ocupado = false)))
      .subscribe({
        next: (resposta) => {
          if (resposta.user) void this.router.navigateByUrl(this.auth.homeFor(resposta.user));
          else this.erro = 'Não foi possível confirmar o acesso. Tente novamente.';
        },
        error: (erro) =>
          (this.erro = getAuthRequestErrorMessage(
            erro,
            'Não foi possível confirmar o código.',
            'A confirmação demorou demais. Tente novamente.',
          )),
      });
  }

  reenviar() {
    if (this.ocupado) return;
    const token = this.auth.getPendingVerificationToken();
    if (!token) {
      this.erro = 'Sua confirmação expirou. Faça login novamente.';
      return;
    }
    this.ocupado = true;
    this.erro = '';
    this.mensagem = '';
    this.auth
      .resendCode(this.email, token)
      .pipe(finalize(() => (this.ocupado = false)))
      .subscribe({
        next: (resposta) => {
          this.aviso = '';
          this.codigo = '';
          this.mensagem = resposta.message || 'Novo código enviado para seu e-mail.';
        },
        error: (erro) =>
          (this.erro = getAuthRequestErrorMessage(
            erro,
            'Não foi possível reenviar o código.',
            'O reenvio demorou demais. Tente novamente.',
          )),
      });
  }
}

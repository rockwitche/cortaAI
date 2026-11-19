import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';

declare var MercadoPago: any;

@Component({
  selector: 'app-pagamento',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pagamento.html',
  styleUrls: ['./pagamento.scss'],
})
export class PagamentoComponent implements OnInit {
  tipoPagamento: string = 'credit_card';
  planoSelecionado: string = '';
  planoPreco: string = '';
  planoDescricao: string = '';
  planoRecursos: string[] = [];

  // Campos do cartão
  numeroCartaoDisplay: string = '';
  nomeCartao: string = '';
  validadeCartao: string = '';
  cvcCartao: string = '';
  cpfDisplay: string = '';

  // Estado
  processando = false;
  mercadoPagoPronto = false;
  carregandoMercadoPago = true;
  erroMercadoPago: string | null = null;
  toast: { mensagem: string; tipo: 'sucesso' | 'erro' } | null = null;
  private toastTimer: any;
  private mp: any;

  private apiUrl = '/api';

  private planos: Record<
    string,
    { preco: string; valor: number; descricao: string; recursos: string[] }
  > = {
    PROFISSIONAL: {
      preco: 'R$ 29,90',
      valor: 29.9,
      descricao: 'Para barbeiros estabelecidos',
      recursos: [
        '3 barbearias',
        '5 barbeiros',
        '10 serviços',
        'Agendamentos ilimitados',
        'Gestão de clientes',
        'Lembrete WhatsApp',
      ],
    },
    PREMIUM: {
      preco: 'R$ 59,90',
      valor: 59.9,
      descricao: 'Tudo ilimitado para seu negócio',
      recursos: [
        'Barbearias ilimitadas',
        'Barbeiros ilimitados',
        'Serviços ilimitados',
        'Agendamentos ilimitados',
        'Relatórios de receita',
        'Lembrete WhatsApp',
      ],
    },
  };

  // Bandeiras de cartão
  bandeira: { nome: string; icone: string; cor: string } | null = null;
  private bandeiras: Record<string, { nome: string; icone: string; cor: string }> = {
    '4': { nome: 'Visa', icone: 'fa-brands fa-cc-visa', cor: '#1a1f71' },
    '5': { nome: 'Mastercard', icone: 'fa-brands fa-cc-mastercard', cor: '#eb001b' },
    '3': { nome: 'Amex', icone: 'fa-brands fa-cc-amex', cor: '#006fcf' },
    '6': { nome: 'Elo', icone: 'fa-solid fa-credit-card', cor: '#000' },
  };

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: object,
    @Inject(DOCUMENT) private document: Document,
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      const plano = params['plano'];
      if (!plano || !this.planos[plano]) {
        this.router.navigate(['/dashboard/planos']);
        return;
      }
      this.planoSelecionado = plano;
      this.planoPreco = this.planos[plano].preco;
      this.planoDescricao = this.planos[plano].descricao;
      this.planoRecursos = this.planos[plano].recursos;
    });

    if (isPlatformBrowser(this.platformId)) {
      if (this.verificarConexaoSegura()) this.carregarMercadoPago();
    }
  }

  private verificarConexaoSegura(): boolean {
    // O SDK exige HTTPS inclusive em localhost, mesmo sendo um secure context.
    if (this.document.location?.protocol === 'https:') return true;
    this.definirErroMercadoPago(
      'Para pagar com cartão, abra o site pelo endereço HTTPS do ngrok. O Mercado Pago não aceita cartões nesta página HTTP.',
    );
    return false;
  }

  get formularioValido(): boolean {
    const numero = this.numeroCartaoDisplay.replace(/\s/g, '');
    const cpf = this.cpfDisplay.replace(/\D/g, '');
    const [mes, ano] = this.validadeCartao.split('/');
    return (
      numero.length >= 13 &&
      this.nomeCartao.trim().length >= 3 &&
      mes?.length === 2 &&
      ano?.length === 2 &&
      this.cvcCartao.length >= 3 &&
      cpf.length === 11 &&
      this.mercadoPagoPronto
    );
  }

  private carregarMercadoPago() {
    this.http.get<{ publicKey: string }>(`${this.apiUrl}/pagamento/config`).subscribe({
      next: ({ publicKey }) => this.inicializarMercadoPago(publicKey),
      error: () =>
        this.definirErroMercadoPago(
          'Não foi possível preparar o pagamento. Atualize a página ou tente novamente mais tarde.',
        ),
    });
  }

  private inicializarMercadoPago(publicKey: string, tentativasRestantes = 20) {
    if (!publicKey?.trim()) {
      this.definirErroMercadoPago('A chave pública do pagamento não foi configurada.');
      return;
    }

    if (typeof MercadoPago === 'undefined') {
      if (tentativasRestantes > 0) {
        window.setTimeout(
          () => this.inicializarMercadoPago(publicKey, tentativasRestantes - 1),
          250,
        );
        return;
      }

      this.definirErroMercadoPago('Não foi possível carregar o checkout seguro do Mercado Pago.');
      return;
    }

    try {
      this.mp = new MercadoPago(publicKey, { locale: 'pt-BR' });
      this.mercadoPagoPronto = true;
      this.carregandoMercadoPago = false;
    } catch {
      this.definirErroMercadoPago('Não foi possível inicializar o pagamento seguro.');
    }
  }

  private definirErroMercadoPago(mensagem: string) {
    this.carregandoMercadoPago = false;
    this.mercadoPagoPronto = false;
    this.erroMercadoPago = mensagem;
    this.mostrarToast(mensagem, 'erro');
  }

  onNumeroInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length > 16) value = value.slice(0, 16);
    this.numeroCartaoDisplay = value.replace(/(\d{4})(?=\d)/g, '$1 ');
    input.value = this.numeroCartaoDisplay;

    // Detectar bandeira
    const primeiro = value.charAt(0);
    this.bandeira = this.bandeiras[primeiro] || null;
  }

  onValidadeInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length > 4) value = value.slice(0, 4);
    if (value.length >= 3) {
      value = value.slice(0, 2) + '/' + value.slice(2);
    }
    this.validadeCartao = value;
    input.value = value;
  }

  onCvcInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length > 4) value = value.slice(0, 4);
    this.cvcCartao = value;
    input.value = value;
  }

  onCpfInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);
    // Máscara CPF
    if (value.length > 9) {
      this.cpfDisplay = value.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
    } else if (value.length > 6) {
      this.cpfDisplay = value.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
    } else if (value.length > 3) {
      this.cpfDisplay = value.replace(/(\d{3})(\d{1,3})/, '$1.$2');
    } else {
      this.cpfDisplay = value;
    }
    input.value = this.cpfDisplay;
  }

  async processarPagamento() {
    if (!this.verificarConexaoSegura()) return;
    if (this.processando || !this.formularioValido) return;

    if (!this.mp) {
      this.mostrarToast(
        'O checkout seguro ainda não está pronto. Tente novamente em instantes.',
        'erro',
      );
      return;
    }

    this.processando = true;

    try {
      const [mes, ano] = this.validadeCartao.split('/');
      const numero = this.numeroCartaoDisplay.replace(/\s/g, '');
      const cpf = this.cpfDisplay.replace(/\D/g, '');

      // Criar token do cartão via MercadoPago.js
      const tokenData: any = {
        cardNumber: numero,
        cardholderName: this.nomeCartao,
        cardExpirationMonth: mes,
        cardExpirationYear: '20' + ano,
        securityCode: this.cvcCartao,
        identificationType: 'CPF',
        identificationNumber: cpf,
      };
      if (this.tipoPagamento === 'debit_card') {
        tokenData.payment_method_id = 'debit_card';
      }
      const tokenResponse = await this.mp.createCardToken(tokenData);


      if (!tokenResponse?.id) {
        this.mostrarToast(this.mensagemErroCartao(tokenResponse), 'erro');
        this.processando = false;
        return;
      }

      // Enviar token para o backend criar a assinatura
      this.http
        .post<any>(`${this.apiUrl}/pagamento/assinar`, {
          plano: this.planoSelecionado,
          card_token_id: tokenResponse.id,
        })
        .subscribe({
          next: (res) => {
            if (res.status === 'authorized' || res.status === 'pending') {
              this.mostrarToast(res.message || 'Assinatura criada com sucesso!', 'sucesso');
              setTimeout(() => {
                this.router.navigate(['/dashboard/planos']);
              }, 2000);
            } else {
              this.processando = false;
              this.mostrarToast(res.message || 'Erro ao criar assinatura.', 'erro');
            }
          },
          error: (err) => {
            this.processando = false;
            this.mostrarToast(err.error?.message || 'Erro ao criar assinatura.', 'erro');
          },
        });
    } catch (error: any) {
      this.processando = false;
      this.mostrarToast(this.mensagemErroCartao(error), 'erro');
    }
  }

  private mensagemErroCartao(error: unknown): string {
    // O SDK pode rejeitar com string, array ou objeto. Não exibir payloads do cartão.
    const erro: any = Array.isArray(error) ? error[0] : error;
    const detalhe = typeof erro === 'string' ? erro : erro?.message || '';
    if (/SSL|secure connection/i.test(detalhe)) {
      return 'O Mercado Pago exige HTTPS. Abra o site pelo endereço seguro do ngrok e tente novamente.';
    }
    const causa = erro?.cause?.[0] || erro;
    const mensagens: Record<string, string> = {
      '205': 'Informe o número do cartão.',
      E301: 'Confira o número do cartão.',
      E203: 'Confira o código de segurança do cartão.',
      '224': 'Informe o código de segurança do cartão.',
      '221': 'Informe o nome do titular do cartão.',
      '316': 'Confira o nome do titular do cartão.',
      '214': 'Informe o CPF do titular.',
      '324': 'Confira o CPF do titular.',
      '208': 'Informe o mês de validade do cartão.',
      '209': 'Informe o ano de validade do cartão.',
      '325': 'Confira o mês de validade do cartão.',
      '326': 'Confira o ano de validade do cartão.',
    };
    return mensagens[String(causa?.code)] ||
      'Não foi possível validar o cartão no Mercado Pago. Confira os dados e sua conexão e tente novamente.';
  }

  voltar() {
    this.router.navigate(['/dashboard/planos']);
  }

  mostrarToast(mensagem: string, tipo: 'sucesso' | 'erro') {
    this.toast = { mensagem, tipo };
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toast = null;
    }, 4000);
  }
}

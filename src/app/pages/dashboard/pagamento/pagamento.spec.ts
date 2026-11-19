import { fakeAsync, tick } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { PagamentoComponent } from './pagamento';

describe('Checkout seguro', () => {
  function setup(protocol: string) {
    const http = jasmine.createSpyObj('HttpClient', ['get', 'post']);
    const component = new PagamentoComponent(
      {} as Router,
      { queryParams: of({ plano: 'PROFISSIONAL' }) } as unknown as ActivatedRoute,
      http as HttpClient,
      'browser' as unknown as object,
      { location: { protocol } } as Document,
    );
    component.numeroCartaoDisplay = '5480 8328 0103 3311';
    component.nomeCartao = 'APRO';
    component.validadeCartao = '11/30';
    component.cvcCartao = '123';
    component.cpfDisplay = '12345678909';
    component.mercadoPagoPronto = true;
    const sdk = jasmine.createSpyObj('MercadoPago', ['createCardToken']);
    (component as any).mp = sdk;
    return { component, http, sdk };
  }

  it('bloqueia HTTP antes de enviar qualquer dado do cartão', fakeAsync(() => {
    const { component, http, sdk } = setup('http:');
    component.ngOnInit();
    component.processarPagamento();
    tick();
    expect(component.erroMercadoPago).toContain('HTTPS');
    expect(component.mercadoPagoPronto).toBeFalse();
    expect(http.get).not.toHaveBeenCalled();
    expect(sdk.createCardToken).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
    tick(4000);
  }));

  it('explica a rejeição SSL retornada como string pelo SDK', fakeAsync(() => {
    const { component, http, sdk } = setup('https:');
    sdk.createCardToken.and.returnValue(Promise.reject('SSL certificate is required to operate.'));
    component.processarPagamento();
    tick();
    expect(component.toast?.mensagem).toContain('HTTPS');
    expect(component.processando).toBeFalse();
    expect(http.post).not.toHaveBeenCalled();
    tick(4000);
  }));

  it('traduz erros de validação em array sem mostrar dados sensíveis', fakeAsync(() => {
    const { component, http, sdk } = setup('https:');
    sdk.createCardToken.and.returnValue(Promise.reject([{ code: 'E301', message: 'sensitive' }]));
    component.processarPagamento();
    tick();
    expect(component.toast?.mensagem).toBe('Confira o número do cartão.');
    expect(http.post).not.toHaveBeenCalled();
    tick(4000);
  }));

  it('envia apenas o token e o plano ao backend em HTTPS', fakeAsync(() => {
    const { component, http, sdk } = setup('https:');
    component.planoSelecionado = 'PROFISSIONAL';
    sdk.createCardToken.and.returnValue(Promise.resolve({ id: 'token-teste' }));
    http.post.and.returnValue(of({ status: 'error', message: 'Teste sem cobrança' }));
    component.processarPagamento();
    tick();
    expect(http.post).toHaveBeenCalledOnceWith('/api/pagamento/assinar', {
      plano: 'PROFISSIONAL', card_token_id: 'token-teste',
    });
    tick(4000);
  }));
});

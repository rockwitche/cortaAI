import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
@Component({selector:'app-suporte', standalone:true, imports:[FormsModule],
 template: `<main><h1>Como podemos ajudar?</h1><p>Conte sobre um problema ou compartilhe uma ideia para melhorar o CortaAi.</p>
 <form #form="ngForm" (ngSubmit)="enviar()"><label>Tipo de relato<select name="tipo" [(ngModel)]="tipo"><option value="BUG">Reportar um problema</option><option value="SUGESTAO">Enviar uma sugestao</option></select></label>
 <label>Assunto<input name="assunto" [(ngModel)]="assunto" required minlength="3" maxlength="120" placeholder="Resuma seu relato"></label>
 <label>Mensagem<textarea name="mensagem" [(ngModel)]="mensagem" required minlength="10" maxlength="5000" rows="8" placeholder="Descreva o que aconteceu e como podemos reproduzir o problema."></textarea></label>
 <small>{{mensagem.length}} / 5000 caracteres. Nao inclua senhas ou dados de cartao.</small>
 @if (aviso) { <p role="status">{{aviso}}</p> }
 <button [disabled]="form.invalid || enviando">{{enviando ? 'Enviando...' : 'Enviar ao suporte'}}</button></form></main>`,
 styles:[`main{max-width:800px;margin:0 auto;padding:32px 20px;color:#091c2d}h1{font-size:32px;margin-bottom:12px}p,small{line-height:1.6;color:#526477}form{margin-top:28px;padding:32px;background:white;border:1px solid #ddd;border-radius:18px;box-shadow:0 10px 30px #07172508}label{display:block;font-weight:600;margin-bottom:22px}input,select,textarea{display:block;box-sizing:border-box;width:100%;padding:14px;margin-top:8px;border:1px solid #cbd2d9;border-radius:8px;font:inherit;background:#fafbfc}textarea{resize:vertical}button{display:block;margin-top:24px;background:#071725;color:white;border:0;border-radius:10px;padding:15px 24px;font-weight:600;cursor:pointer}button:disabled{opacity:.5;cursor:default}input:focus,textarea:focus,select:focus{outline:2px solid #f2aa24}@media(max-width:600px){form{padding:20px}main{padding:20px 12px}}`]})
export class SuporteComponent {
 private http=inject(HttpClient);
 tipo='BUG'; assunto=''; mensagem=''; enviando=false; aviso='';
 enviar(){if(this.enviando || this.assunto.trim().length<3 || this.mensagem.trim().length<10)return;
 this.enviando=true;this.aviso='';
 this.http.post('/api/suporte',{tipo:this.tipo,assunto:this.assunto.trim(),mensagem:this.mensagem.trim()}).subscribe({
 next:()=>{this.enviando=false;this.aviso='Relato enviado! Obrigado por ajudar a melhorar o CortaAi.';this.assunto='';this.mensagem='';},
 error:()=>{this.enviando=false;this.aviso='Nao foi possivel enviar seu relato. Tente novamente mais tarde. Seu texto foi mantido.';}});
 }
}

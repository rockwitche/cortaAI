import { vi } from 'vitest';
import sharp from 'sharp';
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { saveImage, removeImage } from './images';
import { AgendamentoService } from '../agendamento/agendamento.service';
describe('Fotos e lembretes manuais',()=>{
 it('converte uma imagem real e permite remover o arquivo gerado',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'cortaai-images-')); const previous=process.env.UPLOAD_DIR;process.env.UPLOAD_DIR=dir;
  try {
   const buffer=await sharp({create:{width:10,height:10,channels:3,background:'#fff'}}).png().toBuffer();
   const url=await saveImage({buffer,size:buffer.length} as any);
   const path=join(dir,url.split('/').pop()!);
   expect((await sharp(await readFile(path)).metadata()).format).toBe('webp');
   await removeImage(url);await expect(readFile(path)).rejects.toThrow();
   await expect(saveImage({buffer:Buffer.from('<script>'),size:8} as any)).rejects.toThrow('Imagem invalida');
  }finally{if(previous===undefined)delete process.env.UPLOAD_DIR;else process.env.UPLOAD_DIR=previous;await rm(dir,{recursive:true,force:true});}
 });
 it('inclui lembrete da madrugada seguinte no fuso de Fortaleza',async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-11-17T02:50:00Z'));
  try {
   const db:any={user:{findUnique:async()=>({plano:'PROFISSIONAL'})},barbearia:{findMany:async()=>[{id:'shop',mensagemLembrete:'Ola {nome}, {horario}'}]},agendamento:{findMany:vi.fn(async()=>[{id:'a',barbeariaId:'shop',nomeCliente:'Ana',data:'2026-11-17',horario:'00:10',servico:{nome:'Corte'},barbeiro:{nome:'Jose'},barbearia:{nome:'Loja'}}])}};
   const result=await new AgendamentoService(db).findLembretesPendentes('owner');
   expect(result[0].mensagemFormatada).toBe('Ola Ana, 00:10');
   expect(db.agendamento.findMany.mock.calls[0][0].where.data.in).toEqual(['2026-11-16','2026-11-17']);
  }finally{vi.useRealTimers();}
 });
});

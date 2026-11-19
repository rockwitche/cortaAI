import sharp from 'sharp';
import { BadRequestException } from '@nestjs/common';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { join, resolve } from 'path';
import { randomUUID } from 'crypto';
export const imageRoot = () => resolve(process.env.UPLOAD_DIR || 'uploads/images');
export async function saveImage(file: Express.Multer.File): Promise<string> {
 if(!file || file.size > 5*1024*1024) throw new BadRequestException('Envie uma imagem de ate 5 MB.');
 let buffer:Buffer;
 try { const image=sharp(file.buffer,{limitInputPixels:25000000});const meta=await image.metadata();
 if(!['jpeg','png','webp'].includes(meta.format || '')) throw new Error();
 buffer=await image.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer();
 }catch{throw new BadRequestException('Imagem invalida. Use JPEG, PNG ou WebP.');}
 await mkdir(imageRoot(),{recursive:true});const name=randomUUID()+'.webp';await writeFile(join(imageRoot(),name),buffer,{flag:'wx'});
 return '/uploads/images/'+name;
}
export async function removeImage(url:string) {
 if(!/^\/uploads\/images\/[0-9a-f-]{36}\.webp$/.test(url))return;
 await unlink(join(imageRoot(),url.split('/').pop()!)).catch(()=>{});
}

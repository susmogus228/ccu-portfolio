import {id} from './store.js';

async function inspect(file,allowPDF=false){
 if(!file || !file.size)throw Error('Пустой файл. Выберите другой.');
 if(file.size>10*1024*1024)throw Error('Размер файла превышает 10 МБ. Выберите файл поменьше.');
 const start=String.fromCharCode(...new Uint8Array(await file.slice(0,12).arrayBuffer()));
 if(allowPDF && file.type==='application/pdf' && start.startsWith('%PDF-'))return 'application/pdf';
 const type=start.startsWith('\xff\xd8\xff')?'image/jpeg':start.startsWith('\x89PNG\r\n\x1a\n')?'image/png':
  start.startsWith('RIFF')&&start.slice(8)==='WEBP'?'image/webp':'';
 if(!type||type!==file.type)throw Error(allowPDF?'Выберите PDF, JPG, PNG или WebP.':'Выберите изображение JPG, PNG или WebP.');
 return type;
}
async function decode(file){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  img.src=url;
  try{await img.decode()}catch{throw Error('Изображение повреждено. Выберите другой файл.')}
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h||w*h>36000000||Math.max(w,h)>12000)throw Error('Уменьшите разрешение до 36 мегапикселей и 12 000 пикселей по длинной стороне.');
  return img;
 }finally{URL.revokeObjectURL(url)}
}
export async function image(file,maxSide=2400){
 await inspect(file);
 const img=await decode(file),w=img.naturalWidth,h=img.naturalHeight;
 const factor=Math.min(1,maxSide/Math.max(w,h));
 const cv=document.createElement('canvas');
 cv.width=Math.max(1,Math.round(w*factor));cv.height=Math.max(1,Math.round(h*factor));
 const ctx=cv.getContext('2d');
 ctx.fillStyle=maxSide===1024?'#f6e2d6':'#182b3c';ctx.fillRect(0,0,cv.width,cv.height);
 ctx.drawImage(img,0,0,cv.width,cv.height);
 const result=cv.toDataURL('image/webp',.9);
 if(!result.startsWith('data:image/'))throw Error('Не удалось обработать файл. Попробуйте другое изображение.');
 return result;
}
export async function file(input){
 const mime=await inspect(input,true);
 if(mime!=='application/pdf')await decode(input);
 else {
  const end=await input.slice(-2048).text();
  if(!end.includes('%%EOF'))throw Error('PDF повреждён или прочитан не полностью.');
 }
 return {name:input.name,size:input.size,mime,blob:input.slice(0,input.size,mime),id:id()};
}
export async function download(entry){
 let blob=entry.blob;
 if(!blob){
  const url=new URL(entry.url,location.origin);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/files/'))throw Error('Файл недоступен.');
  let response;
  try{response=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'})}
  catch{throw Error('Нет связи с сервером. Проверьте подключение и повторите попытку.')}
  if(!response.ok)throw Error('Файл недоступен.');
  blob=await response.blob();
 }
 const link=document.createElement('a');
 const objectURL=URL.createObjectURL(blob);
 link.href=objectURL;link.download=entry.name;
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(objectURL),30000);
}

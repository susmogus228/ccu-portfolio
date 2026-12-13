// Keep just the current server response in memory. Django owns the session cookie.
export const id=()=>crypto.randomUUID();
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Almaty'}).format(new Date());
export function activeBanner(b){
 const day=today();
 return b.active&&(!b.from||b.from<=day)&&(!b.until||b.until>=day);
}

function encodePayload(payload){
 // Files stay binary. JSON holds metadata, existing file references and the revision.
 const files=new Map();
 const json=JSON.stringify(payload,function(key,value){
  if(key==='blob'&&value instanceof Blob){
   files.set(this.id,{blob:value,name:this.name});
   return undefined;
  }
  return value;
 });
 if(files.size>15)throw Error('За одно сохранение можно загрузить до 15 файлов.');
 const size=[...files.values()].reduce((sum,f)=>sum+f.blob.size,0);
 const textBytes=new Blob([json]).size;
 if(textBytes>40*1024*1024||size+textBytes>80*1024*1024)throw Error('Уменьшите размер файлов и повторите сохранение.');
 if(!files.size)return json;
 const form=new FormData();
 form.append('payload',json);
 for(const [key,{blob,name}] of files)form.append(key,blob,name);
 return form;
}

export class RequestError extends Error{
 constructor(message,status,code){
  super(message);this.status=status;this.code=code;
 }
}
export function createStore(onExpired){
 let csrf='',data=null,version=0;
 async function request(path,payload,signal){
  const headers={Accept:'application/json'};
  const options={credentials:'same-origin',cache:'no-store',redirect:'error',headers,signal};
  if(payload!==undefined){
   options.method='POST';
   headers['X-CSRFToken']=csrf;
   options.body=encodePayload(payload);
   if(typeof options.body==='string')headers['Content-Type']='application/json';
  }
  let response;
  try{response=await fetch('/api/'+path,options)}
  catch(err){
   if(err.name==='AbortError')throw err;
   throw new RequestError('Нет связи с сервером. Проверьте подключение и повторите попытку.',0);
  }
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result){
   if(response.status===401&&!['login','activate','session'].includes(path))onExpired();
   const fallback=response.status===413?'Уменьшите размер файлов и повторите сохранение.':'Не удалось выполнить запрос. Повторите попытку.';
   throw new RequestError(result?.error||fallback,response.status,result?.code);
  }
  return result;
 }
 async function sessionAction(path,payload,signal){
  const session=await request(path,payload,signal);
  if(!signal?.aborted)csrf=session.csrf;
  return session;
 }
 async function directory(action,fields){
  const current=version;
  const result=await request(action,{directoryRevision:data.directoryRevision,...fields});
  if(current===version)data=result.state;
  return result;
 }
 return {
  get state(){return data},
  get person(){return data?.person},
  get user(){return data?.user},
  checkSession:()=>request('session'),
  session:signal=>sessionAction('session',undefined,signal),
  authenticate:(login,password)=>sessionAction('login',{login:login.trim(),password}),
  activate:(login,code)=>sessionAction('activate',{login:login.trim(),code}),
  logout:()=>sessionAction('logout',{}),
  async changePassword(current,password){
   const session=await sessionAction('password',current===undefined?{password}:{current,password});
   if(data?.user===session.user)data.needsPassword=false;
   return session;
  },
  saveGroup:async fields=>(await directory('groups',fields)).group,
  saveStudent:fields=>directory('students',fields),
  resetCode:id=>directory('reset',{id}),
  deleteStudent:(id,confirmation)=>directory('delete',{id,confirmation}),
  async fieldUsage(typeId){
   const {fields}=await request('usage/'+encodeURIComponent(typeId));
   return new Set(fields);
  },
  clear(){version++;data=null;csrf=''},
  async load(path,signal){
   const current=++version;
   const result=await request(path,undefined,signal);
   if(current===version&&!signal.aborted)data=result;
   return result.user;
  },
  async update(changes){
   const current=version;
   const {revision,catalogueRevision,directoryRevision}=data;
   const catalog='banners' in changes||'types' in changes;
   const payload={catalogueRevision,directoryRevision,changes};
   if(!catalog)payload.revision=revision;
   const result=await request(catalog?'catalogue':'portfolio',payload);
   if(current===version)data=result;
  }
 };
}
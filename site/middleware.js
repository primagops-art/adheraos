import {next,rewrite} from '@vercel/functions';
export const config={matcher:'/:path*'};
export default async function middleware(request){
const url=new URL(request.url);
if(process.env.PRELAUNCH_ENABLED!=='true')return next();
const path=url.pathname;
if(['/em-breve','/em-breve.html','/adhera-symbol.png','/api/prelaunch-login'].includes(path))return next();
const secret=process.env.PRELAUNCH_PASSWORD;
const token=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-adhera-preview=([^;]+)/)?.[1]||'';
const [expires,sig]=token.split('.');
if(secret&&secret.length>=24&&/^\d{13}$/.test(expires||'')&&Number(expires)>Date.now()&&/^[a-f0-9]{64}$/.test(sig||'')){
const enc=new TextEncoder();
const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
const bytes=Uint8Array.from(sig.match(/../g),x=>parseInt(x,16));
if(await crypto.subtle.verify('HMAC',key,bytes,enc.encode('session:'+expires)))return next({headers:{'Cache-Control':'private, no-store'}});
}
if(request.method!=='GET'&&request.method!=='HEAD'||path.startsWith('/api/'))return new Response('Restricted',{status:403,headers:{'Cache-Control':'no-store'}});
return rewrite(new URL('/em-breve.html',url),{headers:{'Cache-Control':'private, no-store'}});
}
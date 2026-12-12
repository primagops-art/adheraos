import {createHmac,timingSafeEqual} from 'node:crypto';
export default async function handler(req,res){
res.setHeader('Cache-Control','no-store');
if(req.method!=='POST')return res.status(405).end();
const secret=process.env.PRELAUNCH_PASSWORD;
if(!secret||secret.length<24)return res.status(503).end();
const password=req.body?.password;
const digest=x=>createHmac('sha256',secret).update(x).digest();
if(typeof password!=='string'||password.length>1024||!timingSafeEqual(digest(password),digest(secret)))return res.status(401).end();
const expires=String(Date.now()+86400000);
const sig=createHmac('sha256',secret).update('session:'+expires).digest('hex');
res.setHeader('Set-Cookie','__Host-adhera-preview='+expires+'.'+sig+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400');
return res.status(200).json({ok:true});
}
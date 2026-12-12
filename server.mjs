// Optional server. Use Node.js 22+ and a TLS reverse proxy for remote access.
import http from 'node:http';
import fs from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,createHash} from 'node:crypto';
const dir=resolve(process.env.TRAINING_DIR||join(homedir(),'.training-v8'));
const www=fileURLToPath(new URL('../',import.meta.url));
if(dir===resolve(www)||dir.startsWith(resolve(www)+'/'))throw Error('Datenspeicher außerhalb des Webordners wählen');
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const hash=b=>createHash("sha256").update(b).digest("hex");
if(process.argv[2]==='pair'){
 const secret=randomBytes(32);
 fs.writeFileSync(join(dir,hash(hash(secret))+'.json'),JSON.stringify({revision:0,payload:null}),{flag:'wx',mode:0o600});
 console.log(secret.toString('base64'));process.exit(0)
}
const port=Number(process.env.PORT||8787);
const types={'/index.html':'text/html; charset=utf-8','/manifest.json':'application/manifest+json','/sw.js':'application/javascript','/icon-180.png':'image/png','/icon-192.png':'image/png','/icon-512.png':'image/png'};
const allowed=new Set(['http://127.0.0.1:'+port,'http://localhost:'+port,...(process.env.ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)]);
const limit=8*1024*1024;
http.createServer(async(req,res)=>{
 const send=(n,data={})=>{res.writeHead(n,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 try{
 res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");
 const path=req.url==='/'?'/index.html':req.url;
 if(req.method==='GET'&&/^\/clips\/[a-zA-Z0-9_-]+\.mp4$/.test(path)){
 const file=join(www,path);
 if(!fs.existsSync(file))return send(404);
 const bytes=fs.readFileSync(file);
 res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':bytes.length,'Cache-Control':'no-cache'});res.end(bytes);return
 }
 if(Object.hasOwn(types,path)&&req.method==='GET'){
 const content=fs.readFileSync(join(www,path));res.writeHead(200,{'Content-Type':types[path],'Cache-Control':'no-cache'});res.end(content);return
 }
 if(path!=='/api/training')return send(404);
 const origin=req.headers.origin;
 if(origin){
 if(!allowed.has(origin))return send(403);
 res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");
 res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.setHeader("Access-Control-Allow-Methods","GET, PUT, OPTIONS")
 }
 if(req.method==="OPTIONS")return send(204);
 const token=/^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization||'')?.[1];
 if(!token)return send(403);
 const file=join(dir,hash(token)+'.json');if(!fs.existsSync(file))return send(403);
 if(req.method==='GET')return send(200,JSON.parse(fs.readFileSync(file,'utf8')));
 if(req.method!=='PUT')return send(405);
 if(Number(req.headers["content-length"])>limit)return send(413);
 let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>limit)return send(413);chunks.push(chunk)}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return send(400)}
 if(!body||typeof body.payload!=="string"||body.payload.length<40||!/^[a-zA-Z0-9+/]+=*$/.test(body.payload))return send(400);
 const current=JSON.parse(fs.readFileSync(file,'utf8'));
 if(current.revision!==body.revision)return send(409);
 const revision=current.revision+1;
 const tmp=file+'.'+randomBytes(8).toString("hex");
 fs.writeFileSync(tmp,JSON.stringify({revision,payload:body.payload}),{mode:0o600,flag:'wx'});fs.renameSync(tmp,file);
 return send(200,{revision})
 }catch{if(!res.headersSent)send(500)}
}).listen(port,'127.0.0.1',()=>console.log("Training läuft lokal auf http://127.0.0.1:"+port));


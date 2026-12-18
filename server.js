import { createServer } from 'node:http';
import { readFileSync, mkdirSync, readdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, initialize } from './database.js';
import { check } from './availability.js';
import { createApi } from './api.js';

const assets = new URL('./public/',import.meta.url);
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.webmanifest':'application/manifest+json','.png':'image/png'};
const files=new Map(readdirSync(assets).filter(f=>types[extname(f)]).map(f=>['/'+f,readFileSync(new URL(f,assets))]));

export function buildServer(db,demo=false) {
  const api=createApi(db,demo);
  return createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    res.setHeader('Cache-Control','no-store');
    const path=req.url.split('?')[0].replace(/^\/$/,'/index.html');
    if(req.method==='GET' && files.has(path)) {
      res.setHeader('Content-Type',types[extname(path)]);
      return res.end(files.get(path));
    }
    res.setHeader('Content-Type','application/json; charset=utf-8');
    try {
      check(req.method==='POST' && path.startsWith('/api/'),'Introuvable.',404);
      check(req.headers['content-type']?.split(';')[0]==='application/json' &&
        (!req.headers.origin || new URL(req.headers.origin).host===req.headers.host),'Requête refusée.',403);
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req) {
        body+=chunk;
        check(body.length<=16384,'Requête trop longue.',413);
      }
      let input;
      try { input=JSON.parse(body); } catch { check(false); }
      check(input && typeof input==='object' && !Array.isArray(input));
      if('id' in input) check(Number.isSafeInteger(input.id) && input.id>0);
      res.end(JSON.stringify(await api(path.slice(5),input,req,res)));
    } catch(err) {
      if(!err.status) console.error(err);
      res.statusCode=err.status||500;
      res.end(JSON.stringify({error:err.status?err.message:'Erreur interne.'}));
    }
  });
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const demo=process.argv.includes('--demo');
  const host=demo?'127.0.0.1':(process.env.HOST||'127.0.0.1');
  const port=Number(process.env.PORT||3000);
  mkdirSync('data',{recursive:true});
  const db=openDatabase(demo?'data/demo.sqlite':'data/takwira.sqlite');
  await initialize(db,demo,process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD);
  buildServer(db,demo).listen(port,host,()=>console.log(`Takwira${demo?' (démo locale)':''} • http://${host}:${port}`));
}

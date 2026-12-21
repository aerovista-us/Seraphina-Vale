// Loopback-only developer preview; never publish or reverse proxy this server.
import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createPersonaEngine,createOllamaProvider,diskRegistry,InferenceError} from './persona-engine.mjs';
import {loadRegisteredBundle} from '../personas/platform.mjs';

const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.css':'text/css','.js':'text/javascript; charset=utf-8'};
const failureStatus={invalid_request:400,persona_unavailable:404,busy:429,disabled:503,provider_unavailable:503,provider_timeout:504,provider_invalid:502,cancelled:408};
const publicPages=new Set(['characters/index.html','characters/app.mjs','characters/inference.mjs','characters/memory-panel.mjs','personas/memory.mjs','studio/voice-panel.mjs','personas/registry.mjs','personas/bundle.mjs','personas/platform.mjs','personas/registry.json']);
async function staticFiles(){
  const allowed=new Set(publicPages);
  const registry=await diskRegistry();
  for(const {id} of registry.list()){
    const bundle=await loadRegisteredBundle(registry,id);
    for(const suffix of ['.json','.bundle.json','.knowledge.json','.voice.json'])allowed.add('personas/'+id+suffix);
    for(const asset of bundle.appearance.assets)allowed.add(asset);
    if(bundle.appearance.portrait)allowed.add(bundle.appearance.portrait);
  }
  return allowed;
}
async function body(req){
  const len=Number(req.headers['content-length']);
  if(req.headers['content-type']?.split(';')[0].trim()!=='application/json'||!Number.isSafeInteger(len)||len<2||len>65536)throw new InferenceError('invalid_request');
  let count=0;const chunks=[];
  for await(const c of req){count+=c.length;if(count>65536)throw new InferenceError('invalid_request');chunks.push(c)}
  if(count!==len)throw new InferenceError('invalid_request');
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new InferenceError('invalid_request')}
}
export async function createPlatformServer({engine=createPersonaEngine()}={}){
  const allowed=await staticFiles(),realRoot=await realpath(root);
  const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const json=(status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}};
    const host='127.0.0.1:'+server.address().port,origin='http://'+host;
    if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return json(403,{error:'forbidden'});
    const controller=new AbortController();
    res.once('close',()=>controller.abort());
    try{
      const url=new URL(req.url,origin);
      if(url.origin!==origin)return json(403,{error:'forbidden'});
      if(url.pathname==='/api/persona/status'&&req.method==='GET')return json(200,{state:await engine.status(controller.signal)});
      if(url.pathname==='/api/persona/chat'&&req.method==='POST'){
        if(req.headers.origin!==origin)return json(403,{error:'forbidden'});
        return json(200,await engine.chat(await body(req),controller.signal));
      }
      if(req.method!=='GET')return json(405,{error:'method_not_allowed'});
      let file=decodeURIComponent(url.pathname).replace(/^\//,'');
      if(file===''||file==='characters/')file='characters/index.html';
      if(!allowed.has(file))return json(404,{error:'not_found'});
      const resolved=await realpath(path.join(root,file));
      if(!resolved.startsWith(realRoot+path.sep)||!(await stat(resolved)).isFile())return json(404,{error:'not_found'});
      const data=file==='characters/index.html'?(await readFile(resolved,'utf8')).replace('<body>','<body data-local-preview>'):await readFile(resolved);
      res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream'});res.end(data);
    }catch(e){
      if(res.destroyed)return;
      const code=e instanceof InferenceError?e.code:'unavailable';
      json(failureStatus[code]||503,{error:code});
    }
  });
  return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PERSONA_PORT||8766);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid preview port');
  const provider=createOllamaProvider({model:process.env.PERSONA_MODEL||''});
  const server=await createPlatformServer({engine:createPersonaEngine({provider})});
  server.listen(port,'127.0.0.1',()=>console.log('Local gallery: http://127.0.0.1:'+port+'/characters/'));
}

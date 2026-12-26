// Troca VERSAO_DO_DESENHO em aparelho.js quando algum arquivo de desenho muda, para os banners guardados no aparelho serem refeitos.
// Rode antes de publicar: node ferramentas/versao.mjs
import fs from 'fs'; import {createHash} from 'crypto'; import {fileURLToPath} from 'url'; import path from 'path';
const raiz=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'), le=f=>fs.readFileSync(path.join(raiz,f));
const nomes=le('desenhista.js').toString().match(/importScripts\(([^)]*)\)/)[1].match(/[\w-]+\.js/g).concat('desenhista.js'); const h=createHash('sha1');
for(const n of nomes) h.update(le(n)); for(const p of ['fundos','efeitos','letras']) for(const f of fs.readdirSync(path.join(raiz,p)).sort()) if(/\.(webp|avif|woff2)$/.test(f)) h.update(le(path.join(p,f)));
const v=h.digest('hex').slice(0,10), a=le('aparelho.js').toString(), b=a.replace(/VERSAO_DO_DESENHO='[^']*'/,`VERSAO_DO_DESENHO='${v}'`); if(a!==b) fs.writeFileSync(path.join(raiz,'aparelho.js'),b); console.log(v,a!==b?'trocada':'igual');

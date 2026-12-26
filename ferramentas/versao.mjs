// Troca VERSAO_DO_DESENHO em aparelho.js quando algum arquivo de desenho muda, para os banners guardados no aparelho serem refeitos.
// Rode antes de publicar: node ferramentas/versao.mjs
import fs from 'fs'; import {createHash} from 'crypto'; import {fileURLToPath} from 'url'; import path from 'path';
const raiz=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'), le=f=>fs.readFileSync(path.join(raiz,f));
const nomes=le('desenhista.js').toString().match(/importScripts\(([^)]*)\)/)[1].match(/[\w-]+\.js/g).concat('desenhista.js'); const h=createHash('sha1');
for(const n of nomes) h.update(le(n)); for(const p of ['fundos','efeitos','letras']) for(const f of fs.readdirSync(path.join(raiz,p)).sort()) if(/\.(webp|avif|woff2)$/.test(f)) h.update(le(path.join(p,f)));
const v=h.digest('hex').slice(0,10), a=le('aparelho.js').toString(), b=a.replace(/VERSAO_DO_DESENHO='[^']*'/,`VERSAO_DO_DESENHO='${v}'`); if(a!==b) fs.writeFileSync(path.join(raiz,'aparelho.js'),b); console.log(v,a!==b?'trocada':'igual');

// Versão do site inteiro: entra no endereço dos programas e estilos (?v=), para o aparelho guardar cada versão uma vez só e a nova aparecer na hora.
{ const t=createHash('sha1'), html=le('index.html').toString(), ent=le('entrar/index.html').toString(), sem=h=>h.replace(/data-v="[^"]*"/,'data-v=""').replace(/\?v=\w+/g,''), limpo=sem(html); t.update(limpo); t.update(sem(ent)); for(const f of fs.readdirSync(raiz).filter(f=>/\.(js|css)$/.test(f)&&!f.startsWith('zz-')).sort()) t.update(le(f)); for(const p of ['secoes','letras','amostras','fundos','efeitos','img','logo','entrar']) for(const f of fs.readdirSync(path.join(raiz,p)).sort()) if(/\.(webp|avif|woff2|js|svg|png)$/.test(f)) t.update(le(path.join(p,f)));
  const v=t.digest('hex').slice(0,8), selo=h=>sem(h).replace('data-v=""',`data-v="${v}"`).replace(/(href|src)="((?:entrar\/)?[\w-]+\.(?:js|css))"/g,`$1="$2?v=${v}"`), novo=selo(html); if(selo(ent)!==ent) fs.writeFileSync(path.join(raiz,'entrar/index.html'),selo(ent)); if(novo!==html) fs.writeFileSync(path.join(raiz,'index.html'),novo); console.log('site',v,novo!==html?'trocada':'igual'); }

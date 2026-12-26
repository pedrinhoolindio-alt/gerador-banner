// Junta em publico/ só o que o site usa. Servidores, ferramentas e testes ficam de fora. Rode da raiz: node servidor-site/montar.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), para = path.join(raiz, 'servidor-site/publico'); fs.rmSync(para, { recursive: true, force: true }); fs.mkdirSync(para);
const FORA = /^(\.|servidor-|ferramentas$|sons$|zz-|voz$|LEIA|README|node_modules$|worker$|wrangler)/i;
for (const n of fs.readdirSync(raiz)) if (!FORA.test(n)) fs.cpSync(path.join(raiz, n), path.join(para, n), { recursive: true });
fs.mkdirSync(path.join(para, 'servidor-filmes')); fs.copyFileSync(path.join(raiz, 'servidor-filmes/limpar.js'), path.join(para, 'servidor-filmes/limpar.js'));
// aqui o login fica sempre na frente, mesmo que a página de teste venha sem ele
const pag = path.join(para, 'index.html'); let h = fs.readFileSync(pag, 'utf8'); if (!h.includes('porteiro.js')) h = h.replace('<head><meta charset="utf-8">', m => m + '<script src="entrar/acesso.js"></script><script src="porteiro.js"></script>'); if (!h.includes('porteiro.js')) throw new Error('não achei onde pôr o login'); fs.writeFileSync(pag, h);
// a passagem do servidor pede acesso.js no endereço desta versão, o mesmo da entrada
fs.writeFileSync(path.join(raiz, 'servidor-site/versao.js'), `export default '${/data-v="(\w+)"/.exec(h)[1]}';\n`);
const l = []; (function ver(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? ver(path.join(d, e.name)) : l.push(path.join(d, e.name)); })(para); console.log(l.length + ' arquivos, ' + (l.reduce((s, f) => s + fs.statSync(f).size, 0) / 1e6).toFixed(1) + ' MB');

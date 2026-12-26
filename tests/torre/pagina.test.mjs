// Testes da página: node tests/torre/pagina.test.mjs
// O index.html repete alguns textos, para a língua estar certa antes de o main.js
// carregar. Têm de ser iguais aos de textos.js.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { textosDoSite } from '../../public/torre/textos.js';

const html = readFileSync(new URL('../../public/torre/index.html', import.meta.url), 'utf8');

const pt = textosDoSite('pt');
assert.ok(html.includes(`<html lang="${pt.idioma}">`));
assert.ok(html.includes(`<title>${pt.titulo}</title>`));
assert.ok(html.includes(`id="voltar" href="${pt.inicio}"`));
assert.ok(html.includes(`<span class="texto">${pt.voltar}</span>`));
console.log('ok    o HTML inicial tem os textos portugueses');

const en = textosDoSite('en');
for (const texto of [en.idioma, en.titulo, en.inicio, en.voltar]) assert.ok(html.includes(`= '${texto}';`), texto);
console.log('ok    o script inicial tem os textos ingleses');

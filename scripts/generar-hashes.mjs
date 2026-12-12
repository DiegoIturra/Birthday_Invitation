// Genera los hashes SHA-256 de la lista de invitados para pegarlos en
// HASHES_INVITADOS (index.html), de modo que los nombres no queden legibles
// en el código de la página.
//
// Uso:  node scripts/generar-hashes.mjs [archivo]
//       archivo: un nombre por línea (por defecto invitados.txt). Las líneas
//       vacías y las que empiezan con # se ignoran.
//
// invitados.txt está en .gitignore: la lista en texto plano no debe subirse.

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Debe ser idéntica a normalizarNombre() de index.html.
function normalizarNombre(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

const archivo = process.argv[2] ?? 'invitados.txt';
const nombres = readFileSync(archivo, 'utf8')
  .split(/\r?\n/)
  .filter((linea) => !linea.trim().startsWith('#'))
  .map(normalizarNombre)
  .filter(Boolean);

const hashes = [...new Set(nombres)].map((nombre) =>
  createHash('sha256').update(nombre, 'utf8').digest('hex'),
);

console.log(`const HASHES_INVITADOS = [\n${hashes.map((h) => `      '${h}',`).join('\n')}\n    ];`);
console.error(`${hashes.length} invitado(s).`);

/**
 * @OnlyCurrentDoc
 * (Limita el permiso a esta planilla, en vez de pedir acceso a todas las de la cuenta.)
 *
 * Registro de confirmaciones del cumpleaños.
 *
 * Se pega en la planilla de Google Drive (Extensiones → Apps Script) y se publica
 * como aplicación web. La página (index.html) le envía por POST:
 *   nombre: tal como lo escribió la persona
 *   estado: 'Invitado' | 'No en lista' | 'Sin verificar'
 *   clave:  el nombre normalizado (minúsculas, sin tildes ni espacios extra)
 * y recibe JSON:
 *   { resultado: 'registrado', nombre }     primera vez
 *   { resultado: 'ya_registrado', nombre }  esa clave ya estaba (nombre = el guardado)
 *   { resultado: 'error', mensaje }
 *
 * Solo responde sí/no para el nombre consultado: nunca devuelve la lista completa.
 */

const NOMBRE_HOJA = 'Confirmaciones';
const ENCABEZADOS = ['Fecha', 'Nombre', 'Estado', 'Clave'];
const ESTADOS_VALIDOS = ['Invitado', 'No en lista', 'Sin verificar'];

function doPost(e) {
  const p = (e && e.parameter) || {};
  const nombre = limpiar(p.nombre);
  const clave = limpiar(p.clave);
  const estado = ESTADOS_VALIDOS.indexOf(p.estado) >= 0 ? p.estado : 'Sin verificar';

  if (!nombre || !clave) {
    return responder({ resultado: 'error', mensaje: 'Faltan datos' });
  }

  // Evita que dos confirmaciones simultáneas del mismo nombre queden duplicadas.
  const candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    const hoja = obtenerHoja();
    const ultimaFila = hoja.getLastRow();
    // Columnas B..D = Nombre, Estado, Clave
    const filas = ultimaFila > 1 ? hoja.getRange(2, 2, ultimaFila - 1, 3).getValues() : [];
    const existente = filas.find((fila) => String(fila[2]).trim() === clave);

    if (existente) {
      return responder({ resultado: 'ya_registrado', nombre: String(existente[0]) });
    }

    hoja.appendRow([new Date(), sinFormula(nombre), estado, sinFormula(clave)]);
    return responder({ resultado: 'registrado', nombre: nombre });
  } finally {
    candado.releaseLock();
  }
}

// Abrir la URL /exec en el navegador sirve para comprobar que la implementación funciona.
function doGet() {
  return responder({ ok: true });
}

function obtenerHoja() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(NOMBRE_HOJA);
  if (!hoja) {
    hoja = libro.insertSheet(NOMBRE_HOJA);
    hoja.appendRow(ENCABEZADOS);
    hoja.setFrozenRows(1);
  }
  return hoja;
}

function limpiar(valor) {
  return String(valor || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

// Un texto que empieza con = + - @ se interpretaría como fórmula en la planilla.
function sinFormula(texto) {
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function responder(objeto) {
  return ContentService
    .createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

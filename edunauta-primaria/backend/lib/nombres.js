// Partículas que forman parte de un apellido compuesto ("DE LA CRUZ", "DEL RÍO").
const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y', 'MC', 'MAC', 'VAN', 'VON', 'SAN', 'SANTA']);

function tomarApellido(tokens) {
  const partes = [];
  while (tokens.length > 1 && PARTICULAS.has(tokens[0].toUpperCase())) partes.push(tokens.shift());
  if (tokens.length) partes.push(tokens.shift());
  return partes.join(' ');
}

const limpiar = (s) => (s || '').replace(/\s+/g, ' ').trim();

/**
 * Convierte una línea de una lista en { apellido_paterno, apellido_materno, nombres }.
 * Acepta columnas separadas por tabulador, coma o punto y coma (Excel / CSV),
 * o el formato de lista oficial "PATERNO MATERNO NOMBRE(S)".
 * Quita numeración al inicio ("1.", "12 -").
 */
export function parsearNombre(linea) {
  const texto = linea.replace(/^\s*\d+\s*[.)\-–]?\s*/, '');
  const cols = texto.split(/\t|;|,/).map(limpiar).filter(Boolean);
  if (cols.length >= 3) {
    return { apellido_paterno: cols[0], apellido_materno: cols[1], nombres: cols.slice(2).join(' ') };
  }
  if (cols.length === 2) {
    // "PATERNO MATERNO, NOMBRES"
    const tokens = cols[0].split(' ');
    const paterno = tomarApellido(tokens);
    return { apellido_paterno: paterno, apellido_materno: tokens.join(' '), nombres: cols[1] };
  }
  const tokens = limpiar(texto).split(' ').filter(Boolean);
  if (tokens.length < 2) return null;
  const paterno = tomarApellido(tokens);
  if (tokens.length === 1) return { apellido_paterno: paterno, apellido_materno: '', nombres: tokens[0] };
  const materno = tomarApellido(tokens);
  if (!tokens.length) return { apellido_paterno: paterno, apellido_materno: '', nombres: materno };
  return { apellido_paterno: paterno, apellido_materno: materno, nombres: tokens.join(' ') };
}

// Clave para comparar nombres sin importar mayúsculas, acentos ni espacios.
export function claveNombre(a) {
  return [a.apellido_paterno, a.apellido_materno, a.nombres]
    .map((s) => limpiar(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase())
    .join('|');
}

export function parsearLista(texto) {
  const lineas = (texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // Ignora una fila de encabezado tipo "Apellido paterno, Apellido materno, Nombre".
  if (lineas.length && /apellido|nombre/i.test(lineas[0])) lineas.shift();
  return lineas.map((linea) => ({ linea, alumno: parsearNombre(linea) }));
}

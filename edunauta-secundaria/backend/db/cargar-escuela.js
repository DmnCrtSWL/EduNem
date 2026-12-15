// Carga listas de grupos y el horario de un docente desde un JSON, usando la API del admin.
//
// Uso: API_URL=http://localhost:3001 node db/cargar-escuela.js ruta/datos.json [--aplicar]
// Sin --aplicar solo muestra lo que haría. Requiere ADMIN_USER / ADMIN_PASSWORD (.env).
//
// Formato del JSON:
//   docente: matrícula de personal (PER-AAAA-NNNN)
//   grupos:  { "1A": ["PATERNO MATERNO NOMBRES" | "PATERNO;MATERNO;NOMBRES", …], … }
//   horario: [["FCE" | "INT", "1A", dia(1-5), "HH:MM", "HH:MM"], …]
//
// Es idempotente. Deja cada grupo exactamente con su lista: quita del grupo a quien
// no aparece y borra a los alumnos que quedan sin grupo y sin historial previo.
// En los grupos de la carga, quita las materias sin docente o del mismo docente que
// no estén en el horario (restos de pruebas).
import fs from 'node:fs';
import 'dotenv/config';
import { claveNombre, parsearNombre } from '../lib/nombres.js';

const [archivo, flag] = process.argv.slice(2);
const APLICAR = flag === '--aplicar';
if (!archivo) { console.error('Falta la ruta del JSON'); process.exit(1); }
const datos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
const API = (process.env.API_URL || 'http://localhost:3001') + '/api/admin';

let cookie = '';
async function api(method, url, body) {
  const res = await fetch(API + url, {
    method, headers: { 'Content-Type': 'application/json', cookie }, body: body && JSON.stringify(body),
  });
  cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(`${method} ${url}: ${data?.error}`);
  return data;
}
const escribir = (method, url, body) => (APLICAR ? api(method, url, body) : Promise.resolve(null));

// Las materias del horario, por sigla.
const MATERIAS = {
  FCE: { clave: (g) => `FCE-${g}`, nombre: 'Formación Cívica y Ética' },
  INT: { clave: (g) => `INT-${g}`, nombre: 'Integración Curricular', crear: true },
};

await api('POST', '/auth/login', { usuario: process.env.ADMIN_USER, password: process.env.ADMIN_PASSWORD });
console.log(APLICAR ? '== APLICANDO CAMBIOS ==' : '== VISTA PREVIA (usa --aplicar para guardar) ==');

const docente = (await api('GET', '/personal')).find((p) => p.matricula === datos.docente);
if (!docente) throw new Error(`No existe el docente ${datos.docente}`);
console.log(`Docente: ${docente.nombres} ${docente.apellido_paterno} ${docente.apellido_materno}`);

// 1. Materias que falten en el catálogo (p. ej. Integración Curricular).
let materias = await api('GET', '/materias');
const campos = await api('GET', '/campos-formativos');
for (const [sigla, m] of Object.entries(MATERIAS)) {
  if (!m.crear) continue;
  const grados = [...new Set(datos.horario.filter((h) => h[0] === sigla).map((h) => Number(h[1][0])))];
  for (const g of grados) {
    if (materias.some((x) => x.clave === m.clave(g))) continue;
    console.log(`+ asignatura ${m.nombre} ${g}°`);
    await escribir('POST', '/materias', {
      nombre: m.nombre, clave: m.clave(g), grado: g,
      campo_formativo_id: campos.find((c) => c.clave === 'etica').id,
    });
  }
}
materias = await api('GET', '/materias');

// 2. Grupos y listas.
let grupos = await api('GET', '/grupos');
const sacados = [];
for (const [codigo, lista] of Object.entries(datos.grupos)) {
  const grado = Number(codigo[0]);
  const letra = codigo[1];
  let g = grupos.find((x) => x.grado === grado && x.letra === letra);
  if (!g) {
    console.log(`+ grupo ${grado}°${letra}`);
    g = await escribir('POST', '/grupos', { grado, letra, aula: '' });
    if (!g) { console.log(`  (${lista.length} alumnos por importar)`); continue; }
  }
  const enLista = new Set(lista.map((linea) => claveNombre(parsearNombre(linea))));

  const prev = await api('POST', `/grupos/${g.id}/importar`, { texto: lista.join('\n') });
  const cuenta = {};
  for (const f of prev.filas) cuenta[f.estado] = (cuenta[f.estado] || 0) + 1;
  console.log(`${grado}°${letra}: ${lista.length} en lista →`, JSON.stringify(cuenta));
  for (const f of prev.filas.filter((x) => ['en_otro_grupo', 'invalida', 'duplicada'].includes(x.estado))) {
    console.log(`   ! ${f.estado}: ${f.linea}${f.otro_grupo ? ` (${f.otro_grupo})` : ''}`);
  }
  await escribir('POST', `/grupos/${g.id}/importar`, { texto: lista.join('\n'), confirmar: true });

  // Quien está en el grupo pero no en la lista oficial sale del grupo.
  const detalle = await api('GET', `/grupos/${g.id}`);
  for (const a of detalle.alumnos) {
    if (enLista.has(claveNombre(a))) continue;
    console.log(`   - fuera de ${grado}°${letra}: ${a.matricula} ${a.apellido_paterno} ${a.apellido_materno} ${a.nombres}`);
    sacados.push(a);
    await escribir('DELETE', `/grupos/${g.id}/alumnos/${a.id}`);
  }
}

// Borra a los que quedaron sin grupo y no tienen historial en otro ciclo.
for (const a of sacados) {
  const info = await api('GET', `/alumnos/${a.id}`).catch(() => null);
  if (info && info.historial.length === 0) {
    console.log(`   x borrar alumno sin grupo: ${a.matricula}`);
    await escribir('DELETE', `/alumnos/${a.id}`);
  }
}

// 3. Materias, docente y horario.
grupos = await api('GET', '/grupos');
const porAsignacion = new Map();
for (const [sigla, codigo, dia, inicio, fin] of datos.horario) {
  const k = `${sigla}|${codigo}`;
  if (!porAsignacion.has(k)) porAsignacion.set(k, []);
  porAsignacion.get(k).push({ dia, inicio, fin });
}

// Primero limpia restos de pruebas para que no choquen los horarios nuevos.
for (const codigo of Object.keys(datos.grupos)) {
  const g = grupos.find((x) => x.grado === Number(codigo[0]) && x.letra === codigo[1]);
  if (!g) continue;
  const detalle = await api('GET', `/grupos/${g.id}`);
  const validas = [...porAsignacion.keys()].filter((k) => k.endsWith(`|${codigo}`))
    .map((k) => MATERIAS[k.split('|')[0]].clave(g.grado));
  for (const m of detalle.materias) {
    if (validas.includes(m.clave)) continue;
    if (m.personal_id && m.personal_id !== docente.id) continue;
    console.log(`   - quitar ${m.nombre} de ${codigo} (prueba anterior)`);
    await escribir('DELETE', `/grupos/${g.id}/materias/${m.materia_id}`);
  }
}

for (const [k, bloques] of porAsignacion) {
  const [sigla, codigo] = k.split('|');
  const grado = Number(codigo[0]);
  const g = grupos.find((x) => x.grado === grado && x.letra === codigo[1]);
  const materia = materias.find((m) => m.clave === MATERIAS[sigla].clave(grado));
  const txt = bloques.map((b) => `${'_LMXJV'[b.dia]} ${b.inicio}`).join(', ');
  console.log(`${codigo} ${MATERIAS[sigla].nombre}: ${txt}`);
  if (!APLICAR || !g || !materia) continue;
  await api('POST', `/grupos/${g.id}/materias`, { materia_ids: [materia.id] });
  const asig = await api('PUT', `/grupos/${g.id}/materias/${materia.id}`, { personal_id: null });
  await api('PUT', `/asignaciones/${asig.id}/horario`, { bloques: [] });
}
// En dos pasadas: primero se vacían los horarios y luego se asignan, para no chocar con el estado anterior.
for (const [k, bloques] of porAsignacion) {
  if (!APLICAR) break;
  const [sigla, codigo] = k.split('|');
  const grado = Number(codigo[0]);
  const g = grupos.find((x) => x.grado === grado && x.letra === codigo[1]);
  const materia = materias.find((m) => m.clave === MATERIAS[sigla].clave(grado));
  const asig = await api('PUT', `/grupos/${g.id}/materias/${materia.id}`, { personal_id: docente.id });
  await api('PUT', `/asignaciones/${asig.id}/horario`, { bloques });
}
console.log('Listo.');

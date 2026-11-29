// Carga de prueba: docente Francisco Mota Pérez con Formación Cívica y Ética
// en 2°A, 2°B y 2°D (ciclo activo), sus listas de alumnos y su horario.
// Uso: API_URL=http://localhost:3001 node db/seed-demo.js
// Requiere el backend corriendo. Es idempotente.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

const API = (process.env.API_URL || 'http://localhost:3001') + '/api/admin';
const dir = path.dirname(fileURLToPath(import.meta.url));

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

// Las listas reales de 2°A/B/D viven en src/data/mockGroups.js (raw2A, raw2B, raw2D).
function listas() {
  const src = fs.readFileSync(path.join(dir, '../../src/data/mockGroups.js'), 'utf8');
  const out = {};
  for (const letra of ['A', 'B', 'D']) {
    const m = src.match(new RegExp(`const raw2${letra} = \\[([\\s\\S]*?)\\];`));
    out[letra] = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  }
  return out;
}

const HORARIO = {
  A: [[1, '13:40', '14:30'], [4, '12:50', '13:40']],
  B: [[1, '12:50', '13:40'], [3, '07:30', '08:20']],
  D: [[4, '09:10', '10:00'], [5, '11:10', '12:00']],
};

await api('POST', '/auth/login', { usuario: process.env.ADMIN_USER, password: process.env.ADMIN_PASSWORD });
const roles = await api('GET', '/roles');
const docente = roles.find((r) => r.clave === 'docente');

// Francisco entra a la app (Docente) y al admin (acceso_admin). Correo de prueba: cámbialo por el real.
const datosFrancisco = {
  apellido_paterno: 'Mota', apellido_materno: 'Pérez', nombres: 'Francisco',
  correo: process.env.DEMO_DOCENTE_CORREO || 'francisco.mota@edunem.test', telefono: '',
  roles: [docente.id], acceso_admin: true,
  password: process.env.DEMO_DOCENTE_PASSWORD, password_confirmacion: process.env.DEMO_DOCENTE_PASSWORD,
};
if (!datosFrancisco.password) throw new Error('Define DEMO_DOCENTE_PASSWORD en .env');
const existente = (await api('GET', '/personal')).find(
  (p) => p.apellido_paterno === 'Mota' && p.apellido_materno === 'Pérez' && p.nombres === 'Francisco');
const francisco = existente
  ? await api('PUT', `/personal/${existente.id}`, { ...datosFrancisco, correo: existente.correo || datosFrancisco.correo })
  : await api('POST', '/personal', datosFrancisco);

const fce = (await api('GET', '/materias?grado=2')).find((m) => m.clave === 'FCE-2');
const grupos = await api('GET', '/grupos');
const nombres = listas();

for (const letra of ['A', 'B', 'D']) {
  const g = grupos.find((x) => x.grado === 2 && x.letra === letra)
    ?? await api('POST', '/grupos', { grado: 2, letra, aula: `Aula 2${letra}` });
  const imp = await api('POST', `/grupos/${g.id}/importar`, { texto: nombres[letra].join('\n'), confirmar: true });
  const nuevos = imp.filas.filter((f) => f.estado === 'nuevo').length;
  await api('POST', `/grupos/${g.id}/materias`, { materia_ids: [fce.id] });
  const asig = await api('PUT', `/grupos/${g.id}/materias/${fce.id}`, { personal_id: francisco.id });
  await api('PUT', `/asignaciones/${asig.id}/horario`, {
    bloques: HORARIO[letra].map(([dia, inicio, fin]) => ({ dia, inicio, fin })),
  });
  console.log(`2°${letra}: ${imp.filas.length} en lista, ${nuevos} alumnos nuevos, FCE → Francisco Mota Pérez`);
}

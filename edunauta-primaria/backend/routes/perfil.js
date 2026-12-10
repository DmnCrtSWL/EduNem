import { Router } from 'express';
import { pool } from '../db/index.js';
import { eventosAlumno, hoyCdmx, limpiarDatos, resumenAlumno } from '../lib/perfil.js';
import { calificacionesFirmadas } from '../lib/evaluacion.js';

// Perfil del alumno en el admin (Trabajo Social, Dirección).
const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const int = (v) => (Number.isInteger(Number(v)) ? Number(v) : null);
const txt = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const boolONull = (v) => (v === true || v === false ? v : null);
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

const CAMPOS_TEXTO = [
  'curp', 'domicilio', 'colonia', 'codigo_postal', 'taller', 'tipo_sangre', 'alergias', 'enfermedades',
  'medicamentos', 'discapacidad_bap', 'servicio_medico', 'nss', 'alerta_docentes', 'vive_con',
  'situacion_familiar', 'beca', 'observaciones_ts',
];
const CAMPOS_BOOL = ['internet_en_casa', 'computadora', 'trabaja'];

async function existeAlumno(id) {
  const { rows: [a] } = await pool.query('SELECT id FROM alumnos WHERE id = $1', [id]);
  if (!a) throw Object.assign(new Error('No encontrado'), { status: 404 });
}

r.get('/alumnos/:id/perfil', wrap(async (req, res) => {
  const id = int(req.params.id);
  const { rows: [alumno] } = await pool.query('SELECT * FROM alumnos WHERE id = $1', [id]);
  if (!alumno) return res.status(404).json({ error: 'No encontrado' });
  const [ficha, tutores, historial, docentes, resumen] = await Promise.all([
    pool.query(`SELECT *, to_char(fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento FROM alumno_fichas WHERE alumno_id = $1`, [id]),
    pool.query('SELECT * FROM alumno_tutores WHERE alumno_id = $1 ORDER BY orden, id', [id]),
    pool.query(
      `SELECT c.nombre AS ciclo, c.activo, g.id AS grupo_id, g.grado, g.letra
       FROM inscripciones i JOIN grupos g ON g.id = i.grupo_id JOIN ciclos_escolares c ON c.id = i.ciclo_id
       WHERE i.alumno_id = $1 ORDER BY c.anio_inicio`, [id]),
    pool.query(
      `SELECT m.nombre AS materia, trim(p.nombres || ' ' || p.apellido_paterno || ' ' || p.apellido_materno) AS docente
       FROM inscripciones i JOIN ciclos_escolares c ON c.id = i.ciclo_id AND c.activo
       JOIN asignaciones s ON s.grupo_id = i.grupo_id JOIN materias m ON m.id = s.materia_id
       LEFT JOIN personal p ON p.id = s.personal_id
       WHERE i.alumno_id = $1 ORDER BY m.orden`, [id]),
    resumenAlumno(id),
  ]);
  const calificaciones = await calificacionesFirmadas(id);
  res.json({
    calificaciones,
    alumno,
    ficha: ficha.rows[0] ?? null,
    tutores: tutores.rows,
    historial: historial.rows,
    docentes: docentes.rows,
    resumen,
  });
}));

r.put('/alumnos/:id/ficha', wrap(async (req, res) => {
  const id = int(req.params.id);
  await existeAlumno(id);
  const b = req.body;
  const f = {};
  for (const k of CAMPOS_TEXTO) f[k] = txt(b[k]);
  for (const k of CAMPOS_BOOL) f[k] = boolONull(b[k]);
  f.curp = f.curp.toUpperCase();
  if (f.curp && !/^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/.test(f.curp)) throw bad('La CURP no tiene un formato válido');
  f.sexo = ['F', 'M', 'X'].includes(b.sexo) ? b.sexo : '';
  f.fecha_nacimiento = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha_nacimiento || '') ? b.fecha_nacimiento : null;
  f.num_hermanos = b.num_hermanos === '' || b.num_hermanos == null ? null : int(b.num_hermanos);
  const cols = Object.keys(f);
  await pool.query(
    `INSERT INTO alumno_fichas (alumno_id, ${cols.join(', ')}, actualizado_por, actualizado_en)
     VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')}, $${cols.length + 2}, now())
     ON CONFLICT (alumno_id) DO UPDATE SET
       ${cols.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
       actualizado_por = EXCLUDED.actualizado_por, actualizado_en = now()`,
    [id, ...cols.map((c) => f[c]), req.usuario.id]
  );
  res.json({ ok: true });
}));

function tutor(b) {
  const t = {
    nombre: txt(b.nombre, 200),
    parentesco: txt(b.parentesco, 60),
    telefono: txt(b.telefono, 30),
    telefono_alt: txt(b.telefono_alt, 30),
    correo: txt(b.correo, 200).toLowerCase(),
    ocupacion: txt(b.ocupacion, 120),
    vive_con_alumno: b.vive_con_alumno !== false,
    autorizado_recoger: b.autorizado_recoger !== false,
    contacto_emergencia: b.contacto_emergencia === true,
  };
  if (!t.nombre) throw bad('El nombre del tutor es obligatorio');
  if (t.telefono && !/^[\d\s()+-]{7,20}$/.test(t.telefono)) throw bad('El teléfono no es válido');
  return t;
}

r.post('/alumnos/:id/tutores', wrap(async (req, res) => {
  const id = int(req.params.id);
  await existeAlumno(id);
  const t = tutor(req.body);
  const cols = Object.keys(t);
  const { rows } = await pool.query(
    `INSERT INTO alumno_tutores (alumno_id, ${cols.join(', ')}, orden)
     VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')},
       (SELECT COALESCE(max(orden), 0) + 1 FROM alumno_tutores WHERE alumno_id = $1)) RETURNING *`,
    [id, ...cols.map((c) => t[c])]);
  res.status(201).json(rows[0]);
}));

r.put('/tutores/:id', wrap(async (req, res) => {
  const t = tutor(req.body);
  const cols = Object.keys(t);
  const { rows } = await pool.query(
    `UPDATE alumno_tutores SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
    [int(req.params.id), ...cols.map((c) => t[c])]);
  if (!rows[0]) return res.status(404).json({ error: 'No encontrado' });
  res.json(rows[0]);
}));

r.delete('/tutores/:id', wrap(async (req, res) => {
  await pool.query('DELETE FROM alumno_tutores WHERE id = $1', [int(req.params.id)]);
  res.status(204).end();
}));

r.get('/alumnos/:id/eventos', wrap(async (req, res) => {
  res.json(await eventosAlumno(int(req.params.id), {
    limite: Math.min(int(req.query.limite) || 100, 500),
    antesDe: int(req.query.antes) || null,
  }));
}));

// Seguimiento de Trabajo Social (canalización, entrevista, visita, acuerdo…).
r.post('/alumnos/:id/seguimiento', wrap(async (req, res) => {
  const id = int(req.params.id);
  await existeAlumno(id);
  const datos = limpiarDatos('seguimiento_ts', { categoria: txt(req.body.categoria, 60), texto: txt(req.body.texto) });
  if (!datos.texto) throw bad('Escribe el seguimiento');
  const { rows } = await pool.query(
    `INSERT INTO alumno_eventos (alumno_id, tipo, datos, fecha, personal_id, usuario_id)
     VALUES ($1, 'seguimiento_ts', $2, $3, $4, $5) RETURNING id`,
    [id, datos, hoyCdmx(), req.usuario.personal_id, req.usuario.id]);
  res.status(201).json(rows[0]);
}));

r.use((err, _req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  next(err);
});

export default r;

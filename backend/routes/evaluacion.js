import { Router } from 'express';
import { pool } from '../db/index.js';
import { RUBROS, evaluacionClase, periodosDe, ponderacionesDe } from '../lib/evaluacion.js';
import { hoyCdmx } from '../lib/perfil.js';

// Evaluación continua en la app de docentes. Se monta dentro de /api/app,
// así que todas las rutas ya exigen sesión de Docente.
const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const int = (v) => (Number.isInteger(Number(v)) && v !== '' && v !== null ? Number(v) : null);
const txt = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const fecha = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const TIPOS = ['tarea', 'trabajo', 'examen'];
const ASISTENCIAS = ['present', 'absent', 'late'];

// La asignación debe ser del docente y del ciclo activo.
async function miAsignacion(asignacionId, personalId) {
  const { rows: [a] } = await pool.query(
    `SELECT s.id, s.grupo_id FROM asignaciones s
     JOIN grupos g ON g.id = s.grupo_id JOIN ciclos_escolares c ON c.id = g.ciclo_id AND c.activo
     WHERE s.id = $1 AND s.personal_id = $2`, [asignacionId, personalId]);
  if (!a) throw bad('Clase no encontrada', 404);
  return a;
}

async function miActividad(id, personalId) {
  const { rows: [a] } = await pool.query(
    `SELECT ac.*, to_char(ac.fecha, 'YYYY-MM-DD') AS fecha FROM actividades ac JOIN asignaciones s ON s.id = ac.asignacion_id
     WHERE ac.id = $1 AND s.personal_id = $2`, [id, personalId]);
  if (!a) throw bad('Actividad no encontrada', 404);
  return a;
}

async function miSesion(id, personalId) {
  const { rows: [sc] } = await pool.query(
    `SELECT sc.*, to_char(sc.fecha, 'YYYY-MM-DD') AS fecha, s.grupo_id FROM sesiones_clase sc
     JOIN asignaciones s ON s.id = sc.asignacion_id
     WHERE sc.id = $1 AND s.personal_id = $2`, [id, personalId]);
  if (!sc) throw bad('Clase no encontrada', 404);
  return sc;
}

async function asegurarSesion(asignacionId, dia, personalId, db = pool) {
  const { rows: [sc] } = await db.query(
    `INSERT INTO sesiones_clase (asignacion_id, fecha, personal_id) VALUES ($1, $2, $3)
     ON CONFLICT (asignacion_id, fecha) DO UPDATE SET asignacion_id = EXCLUDED.asignacion_id
     RETURNING id`, [asignacionId, dia, personalId]);
  return sc.id;
}

// Llamado desde POST /eventos: la asistencia y las participaciones que
// marca el docente en la lista quedan en la clase del día.
export async function aplicarASesion(e, personalId) {
  const asignacionId = Number(e.asignacion_id);
  const alumnoId = Number(e.alumno_id);
  const valor = e.datos?.valor;
  if (e.tipo === 'asistencia' && ASISTENCIAS.includes(valor)) {
    const sid = await asegurarSesion(asignacionId, e.fecha, personalId);
    await pool.query(
      `INSERT INTO sesion_alumnos (sesion_id, alumno_id, asistencia) VALUES ($1, $2, $3)
       ON CONFLICT (sesion_id, alumno_id) DO UPDATE SET asistencia = EXCLUDED.asistencia`, [sid, alumnoId, valor]);
  } else if (e.tipo === 'participacion' && Number.isInteger(valor) && valor >= 0 && valor < 100) {
    const sid = await asegurarSesion(asignacionId, e.fecha, personalId);
    await pool.query(
      `INSERT INTO sesion_alumnos (sesion_id, alumno_id, participaciones) VALUES ($1, $2, $3)
       ON CONFLICT (sesion_id, alumno_id) DO UPDATE SET participaciones = EXCLUDED.participaciones`, [sid, alumnoId, valor]);
  }
}

// ─── Clases impartidas (el "paquete" de cada día) ──────────────────
r.get('/asignaciones/:id/sesiones', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const { rows } = await pool.query(
    `SELECT sc.id, to_char(sc.fecha, 'YYYY-MM-DD') AS fecha, sc.tema,
       (SELECT count(*) FROM sesion_alumnos sa WHERE sa.sesion_id = sc.id AND sa.asistencia = 'absent')::int AS faltas,
       (SELECT COALESCE(sum(participaciones), 0) FROM sesion_alumnos sa WHERE sa.sesion_id = sc.id)::int AS participaciones,
       (SELECT count(*) FROM actividades ac WHERE ac.asignacion_id = sc.asignacion_id AND ac.fecha = sc.fecha)::int AS actividades
     FROM sesiones_clase sc WHERE sc.asignacion_id = $1 ORDER BY sc.fecha DESC`, [a.id]);
  res.json(rows);
}));

// Abre (o crea) la clase de una fecha: útil para capturar una clase pasada.
r.post('/asignaciones/:id/sesiones', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const dia = fecha(req.body.fecha) || hoyCdmx();
  if (dia > hoyCdmx()) throw bad('No se puede abrir una clase en fecha futura');
  res.status(201).json({ id: await asegurarSesion(a.id, dia, req.usuario.personal_id) });
}));

r.get('/sesiones/:id', wrap(async (req, res) => {
  const sc = await miSesion(int(req.params.id), req.usuario.personal_id);
  const [alumnos, actividades] = await Promise.all([
    pool.query(
      `SELECT a.id AS alumno_id, a.apellido_paterno, a.apellido_materno, a.nombres,
         COALESCE(sa.asistencia, 'present') AS asistencia, COALESCE(sa.participaciones, 0) AS participaciones
       FROM inscripciones i JOIN alumnos a ON a.id = i.alumno_id AND a.estatus = 'activo'
       LEFT JOIN sesion_alumnos sa ON sa.sesion_id = $1 AND sa.alumno_id = a.id
       WHERE i.grupo_id = $2 ORDER BY a.apellido_paterno, a.apellido_materno, a.nombres`, [sc.id, sc.grupo_id]),
    pool.query(
      `SELECT id, tipo, nombre FROM actividades WHERE asignacion_id = $1 AND fecha = $2 ORDER BY id`,
      [sc.asignacion_id, sc.fecha]),
  ]);
  res.json({ ...sc, alumnos: alumnos.rows, actividades: actividades.rows });
}));

r.put('/sesiones/:id', wrap(async (req, res) => {
  const sc = await miSesion(int(req.params.id), req.usuario.personal_id);
  await pool.query('UPDATE sesiones_clase SET tema = $2 WHERE id = $1', [sc.id, txt(req.body.tema, 300)]);
  res.json({ ok: true });
}));

// Corrige asistencia o participaciones de un alumno en una clase.
r.put('/sesiones/:id/alumnos/:alumnoId', wrap(async (req, res) => {
  const sc = await miSesion(int(req.params.id), req.usuario.personal_id);
  const alumnoId = int(req.params.alumnoId);
  const { rows: [ins] } = await pool.query('SELECT 1 FROM inscripciones WHERE grupo_id = $1 AND alumno_id = $2', [sc.grupo_id, alumnoId]);
  if (!ins) throw bad('El alumno no está en este grupo');
  const asistencia = ASISTENCIAS.includes(req.body.asistencia) ? req.body.asistencia : null;
  const part = int(req.body.participaciones);
  if (part != null && (part < 0 || part > 99)) throw bad('Participaciones fuera de rango');
  await pool.query(
    `INSERT INTO sesion_alumnos (sesion_id, alumno_id, asistencia, participaciones)
     VALUES ($1, $2, COALESCE($3, 'present'), COALESCE($4, 0))
     ON CONFLICT (sesion_id, alumno_id) DO UPDATE SET
       asistencia = COALESCE($3, sesion_alumnos.asistencia),
       participaciones = COALESCE($4, sesion_alumnos.participaciones)`, [sc.id, alumnoId, asistencia, part]);
  res.json({ ok: true });
}));

// ─── Actividades: tareas, trabajos en clase, exámenes ──────────────
function actividad(b) {
  const a = {
    tipo: TIPOS.includes(b.tipo) ? b.tipo : null,
    nombre: txt(b.nombre, 200),
    descripcion: txt(b.descripcion),
    fecha: fecha(b.fecha) || hoyCdmx(),
    calificable: b.calificable !== false,
  };
  if (!a.tipo) throw bad('Tipo de actividad no válido');
  if (!a.nombre) throw bad('Ponle nombre a la actividad');
  return a;
}

r.get('/asignaciones/:id/actividades', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const { rows } = await pool.query(
    `SELECT ac.id, ac.tipo, ac.nombre, ac.descripcion, to_char(ac.fecha, 'YYYY-MM-DD') AS fecha, ac.calificable,
       (SELECT count(*) FROM actividad_resultados r WHERE r.actividad_id = ac.id AND r.entregado)::int AS entregadas,
       (SELECT count(*) FROM inscripciones i JOIN alumnos al ON al.id = i.alumno_id AND al.estatus = 'activo'
         WHERE i.grupo_id = $2)::int AS alumnos
     FROM actividades ac WHERE ac.asignacion_id = $1 ORDER BY ac.fecha DESC, ac.id DESC`, [a.id, a.grupo_id]);
  res.json(rows);
}));

r.post('/asignaciones/:id/actividades', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const ac = actividad(req.body);
  const { rows: [row] } = await pool.query(
    `INSERT INTO actividades (asignacion_id, tipo, nombre, descripcion, fecha, calificable)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [a.id, ac.tipo, ac.nombre, ac.descripcion, ac.fecha, ac.calificable]);
  res.status(201).json(row);
}));

r.get('/actividades/:id', wrap(async (req, res) => {
  const ac = await miActividad(int(req.params.id), req.usuario.personal_id);
  const { rows: [s] } = await pool.query('SELECT grupo_id FROM asignaciones WHERE id = $1', [ac.asignacion_id]);
  const { rows } = await pool.query(
    `SELECT a.id AS alumno_id, a.apellido_paterno, a.apellido_materno, a.nombres,
       COALESCE(r.entregado, false) AS entregado, r.calificacion
     FROM inscripciones i JOIN alumnos a ON a.id = i.alumno_id AND a.estatus = 'activo'
     LEFT JOIN actividad_resultados r ON r.actividad_id = $1 AND r.alumno_id = a.id
     WHERE i.grupo_id = $2 ORDER BY a.apellido_paterno, a.apellido_materno, a.nombres`, [ac.id, s.grupo_id]);
  res.json({ ...ac, alumnos: rows });
}));

r.put('/actividades/:id', wrap(async (req, res) => {
  const ac = await miActividad(int(req.params.id), req.usuario.personal_id);
  const n = actividad(req.body);
  await pool.query(
    `UPDATE actividades SET tipo = $2, nombre = $3, descripcion = $4, fecha = $5, calificable = $6 WHERE id = $1`,
    [ac.id, n.tipo, n.nombre, n.descripcion, n.fecha, n.calificable]);
  res.json({ ok: true });
}));

r.delete('/actividades/:id', wrap(async (req, res) => {
  const ac = await miActividad(int(req.params.id), req.usuario.personal_id);
  await pool.query('DELETE FROM actividades WHERE id = $1', [ac.id]);
  res.status(204).end();
}));

// Marca quién entregó y su calificación: [{ alumno_id, entregado, calificacion }].
r.put('/actividades/:id/resultados', wrap(async (req, res) => {
  const ac = await miActividad(int(req.params.id), req.usuario.personal_id);
  const lista = Array.isArray(req.body.resultados) ? req.body.resultados.slice(0, 200) : [];
  const { rows: grupo } = await pool.query(
    `SELECT i.alumno_id FROM asignaciones s JOIN inscripciones i ON i.grupo_id = s.grupo_id WHERE s.id = $1`, [ac.asignacion_id]);
  const validos = new Set(grupo.map((g) => g.alumno_id));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const x of lista) {
      const alumnoId = int(x.alumno_id);
      if (!validos.has(alumnoId)) continue;
      let cal = x.calificacion === '' || x.calificacion == null ? null : Number(x.calificacion);
      if (cal != null && (!Number.isFinite(cal) || cal < 0 || cal > 10)) throw bad('Las calificaciones van de 0 a 10');
      const entregado = x.entregado === true || cal != null;
      if (!ac.calificable) cal = null;
      await client.query(
        `INSERT INTO actividad_resultados (actividad_id, alumno_id, entregado, calificacion, actualizado_en)
         VALUES ($1,$2,$3,$4, now())
         ON CONFLICT (actividad_id, alumno_id) DO UPDATE SET
           entregado = EXCLUDED.entregado, calificacion = EXCLUDED.calificacion, actualizado_en = now()`,
        [ac.id, alumnoId, entregado, cal]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  res.json({ ok: true });
}));

// ─── Ponderaciones por clase ────────────────────────────────────────
r.get('/asignaciones/:id/ponderaciones', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  res.json(await ponderacionesDe(a.id));
}));

r.put('/asignaciones/:id/ponderaciones', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const p = {};
  for (const rb of RUBROS) {
    const v = int(req.body[rb]) ?? 0;
    if (v < 0 || v > 100) throw bad('Cada porcentaje va de 0 a 100');
    p[rb] = v;
  }
  if (Object.values(p).reduce((x, y) => x + y, 0) !== 100) throw bad('Los porcentajes deben sumar 100%');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const rb of RUBROS) {
      await client.query(
        `INSERT INTO ponderaciones (asignacion_id, rubro, porcentaje) VALUES ($1,$2,$3)
         ON CONFLICT (asignacion_id, rubro) DO UPDATE SET porcentaje = EXCLUDED.porcentaje`, [a.id, rb, p[rb]]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  res.json(p);
}));

// ─── Reporte de evaluación ──────────────────────────────────────────
// ?periodo=<id> limita a ese periodo; sin periodo, todo lo registrado.
r.get('/asignaciones/:id/evaluacion', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const periodos = await periodosDe(a.id);
  const periodo = periodos.find((p) => p.id === int(req.query.periodo)) || null;
  const alumnoId = int(req.query.alumno);
  const ev = await evaluacionClase(a.id, { desde: periodo?.inicio, hasta: periodo?.fin, alumnoId });
  res.json({ ...ev, periodos, periodo });
}));

r.use((err, _req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  next(err);
});

export default r;

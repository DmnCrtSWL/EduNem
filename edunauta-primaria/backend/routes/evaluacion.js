import { Router } from 'express';
import { pool } from '../db/index.js';
import { criteriosDe, evaluacionClase, periodosDe } from '../lib/evaluacion.js';
import { hoyCdmx } from '../lib/perfil.js';

// Evaluación continua en la app de docentes. Se monta dentro de /api/app,
// así que todas las rutas ya exigen sesión de Docente.
const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const int = (v) => (Number.isInteger(Number(v)) && v !== '' && v !== null ? Number(v) : null);
const txt = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const fecha = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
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

// Si la fecha cae en un periodo que el docente ya cerró, no se puede editar.
async function cierreEn(asignacionId, dia) {
  const { rows: [c] } = await pool.query(
    `SELECT p.nombre FROM cierres c JOIN periodos p ON p.id = c.periodo_id
     WHERE c.asignacion_id = $1 AND $2::date BETWEEN p.inicio AND p.fin`, [asignacionId, dia]);
  return c?.nombre || null;
}
async function exigeAbierto(asignacionId, ...dias) {
  for (const d of dias) {
    const nombre = d && (await cierreEn(asignacionId, d));
    if (nombre) throw bad(`${nombre} ya está cerrado y enviado a Dirección. Pide que lo reabran para hacer cambios.`, 409);
  }
}

async function miActividad(id, personalId) {
  const { rows: [a] } = await pool.query(
    `SELECT ac.*, to_char(ac.fecha, 'YYYY-MM-DD') AS fecha,
       (SELECT nombre FROM criterios WHERE id = ac.criterio_id) AS criterio FROM actividades ac JOIN asignaciones s ON s.id = ac.asignacion_id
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
  // La bitácora siempre se guarda; el periodo cerrado solo no cambia su resumen.
  if (e.fecha && (await cierreEn(asignacionId, e.fecha))) return;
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
      `SELECT ac.id, cr.nombre AS criterio, ac.nombre FROM actividades ac LEFT JOIN criterios cr ON cr.id = ac.criterio_id
       WHERE ac.asignacion_id = $1 AND ac.fecha = $2 ORDER BY ac.id`,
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
  await exigeAbierto(sc.asignacion_id, sc.fecha);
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
// El criterio debe ser de la misma clase y sacar su calificación de actividades.
async function criterioValido(asignacionId, criterioId) {
  const { rows: [c] } = await pool.query(
    `SELECT id FROM criterios WHERE id = $1 AND asignacion_id = $2 AND fuente = 'actividades'`, [criterioId, asignacionId]);
  if (!c) throw bad('Elige un criterio de evaluación');
  return c.id;
}

function actividad(b) {
  const a = {
    criterio_id: int(b.criterio_id),
    nombre: txt(b.nombre, 200),
    descripcion: txt(b.descripcion),
    fecha: fecha(b.fecha) || hoyCdmx(),
    calificable: b.calificable !== false,
  };
  if (!a.nombre) throw bad('Ponle nombre a la actividad');
  return a;
}

r.get('/asignaciones/:id/actividades', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const { rows } = await pool.query(
    `SELECT ac.id, ac.criterio_id, cr.nombre AS criterio, ac.nombre, ac.descripcion, to_char(ac.fecha, 'YYYY-MM-DD') AS fecha, ac.calificable,
       (SELECT count(*) FROM actividad_resultados r WHERE r.actividad_id = ac.id AND r.entregado)::int AS entregadas,
       (SELECT count(*) FROM inscripciones i JOIN alumnos al ON al.id = i.alumno_id AND al.estatus = 'activo'
         WHERE i.grupo_id = $2)::int AS alumnos
     FROM actividades ac LEFT JOIN criterios cr ON cr.id = ac.criterio_id
     WHERE ac.asignacion_id = $1 ORDER BY ac.fecha DESC, ac.id DESC`, [a.id, a.grupo_id]);
  res.json(rows);
}));

r.post('/asignaciones/:id/actividades', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const ac = actividad(req.body);
  await criterioValido(a.id, ac.criterio_id);
  await exigeAbierto(a.id, ac.fecha);
  const { rows: [row] } = await pool.query(
    `INSERT INTO actividades (asignacion_id, criterio_id, nombre, descripcion, fecha, calificable)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [a.id, ac.criterio_id, ac.nombre, ac.descripcion, ac.fecha, ac.calificable]);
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
  await criterioValido(ac.asignacion_id, n.criterio_id);
  await exigeAbierto(ac.asignacion_id, ac.fecha, n.fecha);
  await pool.query(
    `UPDATE actividades SET criterio_id = $2, nombre = $3, descripcion = $4, fecha = $5, calificable = $6 WHERE id = $1`,
    [ac.id, n.criterio_id, n.nombre, n.descripcion, n.fecha, n.calificable]);
  res.json({ ok: true });
}));

r.delete('/actividades/:id', wrap(async (req, res) => {
  const ac = await miActividad(int(req.params.id), req.usuario.personal_id);
  await exigeAbierto(ac.asignacion_id, ac.fecha);
  await pool.query('DELETE FROM actividades WHERE id = $1', [ac.id]);
  res.status(204).end();
}));

// Marca quién entregó y su calificación: [{ alumno_id, entregado, calificacion }].
r.put('/actividades/:id/resultados', wrap(async (req, res) => {
  const ac = await miActividad(int(req.params.id), req.usuario.personal_id);
  await exigeAbierto(ac.asignacion_id, ac.fecha);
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

// ─── Criterios de evaluación (libres, por clase) ───────────────────
r.get('/asignaciones/:id/criterios', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  res.json(await criteriosDe(a.id));
}));

// Reemplaza la lista completa: [{ id?, nombre, porcentaje, fuente }].
// Los que no vienen se borran (si no tienen actividades).
r.put('/asignaciones/:id/criterios', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const entrada = Array.isArray(req.body.criterios) ? req.body.criterios.slice(0, 20) : [];
  const lista = entrada.map((c) => ({
    id: int(c.id),
    nombre: txt(c.nombre, 60),
    porcentaje: int(c.porcentaje) ?? 0,
    fuente: c.fuente === 'participacion' ? 'participacion' : 'actividades',
  }));
  if (!lista.length) throw bad('Agrega al menos un criterio');
  if (lista.some((c) => !c.nombre)) throw bad('Cada criterio necesita nombre');
  if (lista.some((c) => c.porcentaje < 0 || c.porcentaje > 100)) throw bad('Cada porcentaje va de 0 a 100');
  if (lista.reduce((x, c) => x + c.porcentaje, 0) !== 100) throw bad('Los porcentajes deben sumar 100%');
  if (lista.filter((c) => c.fuente === 'participacion').length > 1) throw bad('Solo puede haber un criterio de participaciones');
  const nombres = lista.map((c) => c.nombre.toLowerCase());
  if (new Set(nombres).size !== nombres.length) throw bad('Hay criterios con el mismo nombre');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(4207, $1)', [a.id]);
    const { rows: actuales } = await client.query(
      `SELECT c.id, c.nombre, c.fuente, (SELECT count(*) FROM actividades a WHERE a.criterio_id = c.id)::int AS actividades
       FROM criterios c WHERE c.asignacion_id = $1`, [a.id]);
    const porId = new Map(actuales.map((c) => [c.id, c]));
    const quedan = new Set(lista.filter((c) => c.id && porId.has(c.id)).map((c) => c.id));
    for (const c of actuales) {
      if (quedan.has(c.id)) continue;
      if (c.actividades) throw bad(`"${c.nombre}" tiene ${c.actividades} actividades: muévelas a otro criterio antes de quitarlo`);
      await client.query('DELETE FROM criterios WHERE id = $1', [c.id]);
    }
    for (const [i, c] of lista.entries()) {
      const previo = c.id && porId.get(c.id);
      if (previo) {
        if (previo.fuente !== c.fuente && previo.actividades) throw bad(`"${previo.nombre}" tiene actividades: no puede pasar a participaciones`);
        await client.query(
          'UPDATE criterios SET nombre = $2, porcentaje = $3, fuente = $4, orden = $5 WHERE id = $1',
          [c.id, c.nombre, c.porcentaje, c.fuente, i + 1]);
      } else {
        await client.query(
          'INSERT INTO criterios (asignacion_id, nombre, porcentaje, fuente, orden) VALUES ($1,$2,$3,$4,$5)',
          [a.id, c.nombre, c.porcentaje, c.fuente, i + 1]);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  res.json(await criteriosDe(a.id));
}));

// ─── Reporte de evaluación ──────────────────────────────────────────
// ?periodo=<id> limita a ese periodo; sin periodo, todo lo registrado.
r.get('/asignaciones/:id/evaluacion', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const periodos = await periodosDe(a.id);
  const periodo = periodos.find((p) => p.id === int(req.query.periodo)) || null;
  const alumnoId = int(req.query.alumno);
  const ev = await evaluacionClase(a.id, { desde: periodo?.inicio, hasta: periodo?.fin, alumnoId, periodoId: periodo?.id || 0 });
  res.json({ ...ev, periodos, periodo, cierre: periodo ? await cierreDe(a.id, periodo.id) : null });
}));

async function cierreDe(asignacionId, periodoId) {
  const { rows: [c] } = await pool.query(
    `SELECT c.cerrado_en, trim(p.nombres || ' ' || p.apellido_paterno || ' ' || p.apellido_materno) AS cerrado_por
     FROM cierres c LEFT JOIN personal p ON p.id = c.cerrado_por
     WHERE c.asignacion_id = $1 AND c.periodo_id = $2`, [asignacionId, periodoId]);
  return c || null;
}

// Avisos: la fecha de entrega a Dirección es en los próximos 7 días (o fue
// hace menos de 14) y el docente tiene clases sin cerrar y firmar.
r.get('/avisos-cierre', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id AS periodo_id, p.nombre AS periodo, to_char(COALESCE(p.entrega, p.fin), 'YYYY-MM-DD') AS fin,
       (COALESCE(p.entrega, p.fin) - $2::date) AS dias,
       json_agg(json_build_object('asignacion_id', s.id, 'clase', g.grado || '°' || g.letra || ' · ' || m.nombre)
                ORDER BY g.grado, g.letra) AS pendientes
     FROM asignaciones s
     JOIN grupos g ON g.id = s.grupo_id JOIN ciclos_escolares c ON c.id = g.ciclo_id AND c.activo
     JOIN materias m ON m.id = s.materia_id
     JOIN periodos p ON p.ciclo_id = g.ciclo_id AND COALESCE(p.entrega, p.fin) BETWEEN $2::date - 14 AND $2::date + 7
     LEFT JOIN cierres ci ON ci.asignacion_id = s.id AND ci.periodo_id = p.id
     WHERE s.personal_id = $1 AND ci.asignacion_id IS NULL
     GROUP BY p.id ORDER BY p.fin`, [req.usuario.personal_id, hoyCdmx()]);
  res.json(rows);
}));

// Cerrar y firmar: guarda la copia oficial de las calificaciones del periodo.
r.post('/asignaciones/:id/cierres', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const periodo = (await periodosDe(a.id)).find((p) => p.id === int(req.body.periodo));
  if (!periodo) throw bad('Elige el periodo que vas a cerrar');
  if (periodo.inicio > hoyCdmx()) throw bad('El periodo todavía no empieza');
  const ev = await evaluacionClase(a.id, { desde: periodo.inicio, hasta: periodo.fin, periodoId: periodo.id });
  const sinFinal = ev.alumnos.filter((x) => x.final == null).length;
  if (sinFinal && !req.body.confirmarIncompletos) {
    throw bad(`${sinFinal} ${sinFinal === 1 ? 'alumno no tiene' : 'alumnos no tienen'} calificación final.`, 422);
  }
  const { rowCount } = await pool.query(
    `INSERT INTO cierres (asignacion_id, periodo_id, cerrado_por, calificaciones)
     VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [a.id, periodo.id, req.usuario.personal_id, JSON.stringify({ criterios: ev.criterios, alumnos: ev.alumnos })]);
  if (!rowCount) throw bad(`${periodo.nombre} ya estaba cerrado`, 409);
  res.status(201).json(await cierreDe(a.id, periodo.id));
}));

// Ajuste manual de un promedio. criterio null = calificación final;
// valor null = quitar el ajuste y volver al calculado.
r.put('/asignaciones/:id/ajustes', wrap(async (req, res) => {
  const a = await miAsignacion(int(req.params.id), req.usuario.personal_id);
  const { periodo = null, alumno, criterio = null, valor = null } = req.body || {};
  const periodoId = periodo == null ? 0 : int(periodo);
  const per = periodoId ? (await periodosDe(a.id)).find((p) => p.id === periodoId) : null;
  if (periodoId && !per) throw bad('Periodo no válido');
  if (per && (await cierreDe(a.id, per.id))) throw bad(`${per.nombre} ya está cerrado y enviado a Dirección.`, 409);
  const criterioId = criterio == null ? 0 : int(criterio);
  if (criterioId && !(await criteriosDe(a.id)).some((c) => c.id === criterioId)) throw bad('Criterio no válido');
  const { rows: [ins] } = await pool.query(
    'SELECT 1 FROM inscripciones WHERE grupo_id = $1 AND alumno_id = $2', [a.grupo_id, int(alumno)]);
  if (!ins) throw bad('El alumno no es de este grupo');
  if (valor === null || valor === '') {
    await pool.query(
      'DELETE FROM ajustes_promedio WHERE asignacion_id=$1 AND periodo_id=$2 AND alumno_id=$3 AND criterio_id=$4',
      [a.id, periodoId, int(alumno), criterioId]);
  } else {
    const n = Number(valor);
    if (!Number.isFinite(n) || n < 0 || n > 10) throw bad('La calificación va de 0 a 10');
    await pool.query(
      `INSERT INTO ajustes_promedio (asignacion_id, periodo_id, alumno_id, criterio_id, valor)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (asignacion_id, periodo_id, alumno_id, criterio_id)
       DO UPDATE SET valor = EXCLUDED.valor, actualizado = now()`,
      [a.id, periodoId, int(alumno), criterioId, Math.round(n * 10) / 10]);
  }
  res.json({ ok: true });
}));

r.use((err, _req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  next(err);
});

export default r;

import { Router } from 'express';
import { pool } from '../db/index.js';
import evaluacionRoutes, { aplicarASesion } from './evaluacion.js';
import { TIPOS_EVENTO, eventosAlumno, limpiarDatos, resumenAlumno } from '../lib/perfil.js';
import { avanceAlumno, calificacionesFirmadas } from '../lib/evaluacion.js';

// API de la app de docentes. Todas las rutas requieren sesión de Docente.
const r = Router();

// Clases del docente en el ciclo activo: una por materia asignada,
// con su grupo, horario y lista de alumnos activos.
r.get('/clases', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.id AS asignacion_id, g.id AS grupo_id, g.grado, g.letra, g.aula,
         m.nombre AS materia, m.clave AS materia_clave, cf.nombre AS campo_formativo,
         COALESCE((SELECT json_agg(json_build_object('dia', h.dia,
                     'inicio', to_char(h.inicio, 'HH24:MI'), 'fin', to_char(h.fin, 'HH24:MI'))
                   ORDER BY h.dia, h.inicio)
                   FROM horarios h WHERE h.asignacion_id = s.id), '[]') AS horario,
         COALESCE((SELECT json_agg(json_build_object('id', a.id, 'matricula', a.matricula,
                     'apellido_paterno', a.apellido_paterno, 'apellido_materno', a.apellido_materno, 'nombres', a.nombres,
                     -- Participaciones acumuladas en esta clase, sin contar hoy (hoy lo lleva la app).
                     'participaciones', (SELECT COALESCE(sum(sa.participaciones), 0)::int
                        FROM sesiones_clase sc JOIN sesion_alumnos sa ON sa.sesion_id = sc.id
                        WHERE sc.asignacion_id = s.id AND sa.alumno_id = a.id
                          AND sc.fecha < (now() AT TIME ZONE 'America/Mexico_City')::date))
                   ORDER BY a.apellido_paterno, a.apellido_materno, a.nombres)
                   FROM inscripciones i JOIN alumnos a ON a.id = i.alumno_id
                   WHERE i.grupo_id = g.id AND a.estatus = 'activo'), '[]') AS alumnos
       FROM asignaciones s
       JOIN grupos g ON g.id = s.grupo_id
       JOIN ciclos_escolares c ON c.id = g.ciclo_id AND c.activo
       JOIN materias m ON m.id = s.materia_id
       JOIN campos_formativos cf ON cf.id = m.campo_formativo_id
       WHERE s.personal_id = $1
       ORDER BY g.grado, g.letra, m.orden`,
      [req.usuario.personal_id]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Recibe eventos de la bitácora desde la app (en lote; reenviar es seguro
// gracias a cliente_id). Solo acepta alumnos de las clases del docente.
r.post('/eventos', async (req, res, next) => {
  try {
    const eventos = Array.isArray(req.body.eventos) ? req.body.eventos.slice(0, 500) : [];
    const personalId = req.usuario.personal_id;
    const { rows: permitidos } = await pool.query(
      `SELECT s.id AS asignacion_id, i.alumno_id, s.grupo_id
       FROM asignaciones s
       JOIN grupos g ON g.id = s.grupo_id
       JOIN ciclos_escolares c ON c.id = g.ciclo_id AND c.activo
       JOIN inscripciones i ON i.grupo_id = s.grupo_id
       WHERE s.personal_id = $1`, [personalId]);
    const ok = new Map(permitidos.map((p) => [`${p.asignacion_id}|${p.alumno_id}`, p.grupo_id]));
    const aceptados = [];
    const rechazados = [];
    for (const e of eventos) {
      const clave = `${Number(e.asignacion_id)}|${Number(e.alumno_id)}`;
      const valido = TIPOS_EVENTO[e.tipo] && e.tipo !== 'seguimiento_ts' && ok.has(clave)
        && typeof e.cliente_id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.fecha || '');
      if (!valido) { rechazados.push(e.cliente_id ?? null); continue; }
      await pool.query(
        `INSERT INTO alumno_eventos (alumno_id, tipo, datos, fecha, personal_id, usuario_id, asignacion_id, grupo_id, cliente_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (cliente_id) DO NOTHING`,
        [Number(e.alumno_id), e.tipo, limpiarDatos(e.tipo, e.datos), e.fecha, personalId, req.usuario.id,
          Number(e.asignacion_id), ok.get(clave), e.cliente_id.slice(0, 80)]);
      await aplicarASesion(e, personalId);
      aceptados.push(e.cliente_id);
    }
    res.json({ aceptados, rechazados });
  } catch (err) { next(err); }
});

// Perfil que ve el docente: lo necesario para atender al alumno, sin el
// expediente completo de Trabajo Social.
r.get('/alumnos/:id/perfil', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { rows: [permitido] } = await pool.query(
      `SELECT 1 FROM inscripciones i
       JOIN ciclos_escolares c ON c.id = i.ciclo_id AND c.activo
       JOIN asignaciones s ON s.grupo_id = i.grupo_id
       WHERE i.alumno_id = $1 AND s.personal_id = $2 LIMIT 1`, [id, req.usuario.personal_id]);
    if (!permitido) return res.status(404).json({ error: 'Alumno no encontrado en tus clases' });
    const [ficha, tutores, eventos, resumen] = await Promise.all([
      pool.query('SELECT taller, alergias, discapacidad_bap, alerta_docentes FROM alumno_fichas WHERE alumno_id = $1', [id]),
      pool.query(
        `SELECT nombre, parentesco, telefono, contacto_emergencia FROM alumno_tutores
         WHERE alumno_id = $1 ORDER BY orden, id`, [id]),
      eventosAlumno(id, { personalId: req.usuario.personal_id, limite: 30 }),
      resumenAlumno(id, { personalId: req.usuario.personal_id }),
    ]);
    const [calificaciones, clases] = await Promise.all([
      calificacionesFirmadas(id, { personalId: req.usuario.personal_id }),
      avanceAlumno(id, req.usuario.personal_id),
    ]);
    res.json({ ficha: ficha.rows[0] ?? null, tutores: tutores.rows, eventos, resumen, calificaciones, clases });
  } catch (err) { next(err); }
});

// Evaluación continua: clases impartidas, actividades, ponderaciones y reporte.
r.use(evaluacionRoutes);

export default r;

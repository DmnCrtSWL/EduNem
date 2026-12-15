import { pool } from '../db/index.js';

// Tipos de evento de la bitácora y los campos que acepta cada uno.
export const TIPOS_EVENTO = {
  asistencia: ['valor'],                          // present | absent | late
  reaccion: ['mood', 'performance', 'reaction'],
  nota: ['texto'],
  participacion: ['valor'],                      // total de participaciones del día
  tarea: ['valor'],                               // delivered | missing | none
  sos: ['motivo'],
  evaluacion: ['rubrica', 'calificacion'],
  calificacion_periodo: ['calificacion', 'comentario'],
  seguimiento_ts: ['categoria', 'texto'],         // Trabajo Social: canalización, visita, acuerdo…
};

// Deja solo los campos conocidos y recorta textos largos.
export function limpiarDatos(tipo, datos = {}) {
  const out = {};
  for (const k of TIPOS_EVENTO[tipo] || []) {
    const v = datos[k];
    if (v === undefined || v === null || v === '') continue;
    out[k] = typeof v === 'string' ? v.slice(0, 2000) : v;
  }
  return out;
}

// Fecha escolar de hoy en CDMX (AAAA-MM-DD).
export const hoyCdmx = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });

// Resumen calculado de la bitácora. Opcionalmente limitado a un docente.
export async function resumenAlumno(alumnoId, { personalId = null } = {}) {
  const { rows: [r] } = await pool.query(
    `WITH ev AS (
       SELECT * FROM alumno_eventos WHERE alumno_id = $1 AND ($2::int IS NULL OR personal_id = $2)
     ),
     -- Asistencia: todas las clases impartidas del ciclo activo. Sin registro
     -- del alumno = presente (la app solo anota a quien falta o participa).
     asis AS (
       SELECT COALESCE(sa.asistencia, 'present') AS valor
       FROM inscripciones i
       JOIN ciclos_escolares c ON c.id = i.ciclo_id AND c.activo
       JOIN asignaciones s ON s.grupo_id = i.grupo_id AND ($2::int IS NULL OR s.personal_id = $2)
       JOIN sesiones_clase sc ON sc.asignacion_id = s.id
       LEFT JOIN sesion_alumnos sa ON sa.sesion_id = sc.id AND sa.alumno_id = i.alumno_id
       WHERE i.alumno_id = $1
     ),
     tar AS (
       SELECT DISTINCT ON (fecha, asignacion_id) datos->>'valor' AS valor
       FROM ev WHERE tipo = 'tarea' ORDER BY fecha, asignacion_id, creado_en DESC
     )
     SELECT
       (SELECT count(*) FROM asis)::int AS clases_registradas,
       (SELECT count(*) FROM asis WHERE valor = 'absent')::int AS faltas,
       (SELECT count(*) FROM asis WHERE valor = 'late')::int AS retardos,
       (SELECT count(*) FROM tar WHERE valor = 'delivered')::int AS tareas_entregadas,
       (SELECT count(*) FROM tar WHERE valor = 'missing')::int AS tareas_faltantes,
       (SELECT count(*) FROM ev WHERE tipo = 'nota')::int AS notas,
       (SELECT count(*) FROM ev WHERE tipo = 'sos')::int AS sos,
       (SELECT count(*) FROM ev WHERE tipo = 'sos' AND creado_en > now() - interval '30 days')::int AS sos_30d,
       (SELECT count(*) FROM ev WHERE tipo = 'reaccion' AND datos->>'mood' NOT IN ('normal', '')
          AND creado_en > now() - interval '30 days')::int AS reacciones_atencion_30d,
       (SELECT count(*) FROM ev WHERE tipo = 'seguimiento_ts')::int AS seguimientos_ts,
       (SELECT max(creado_en) FROM ev) AS ultimo_evento`,
    [alumnoId, personalId]
  );
  const presentes = r.clases_registradas - r.faltas;
  return {
    ...r,
    asistencia_pct: r.clases_registradas ? Math.round((presentes / r.clases_registradas) * 100) : null,
  };
}

// Eventos con el nombre de quien registró y la materia/grupo.
export async function eventosAlumno(alumnoId, { personalId = null, limite = 100, antesDe = null } = {}) {
  const { rows } = await pool.query(
    `SELECT e.id, e.tipo, e.datos, to_char(e.fecha, 'YYYY-MM-DD') AS fecha, e.creado_en,
       CASE WHEN p.id IS NULL THEN 'Administración'
            ELSE trim(p.nombres || ' ' || p.apellido_paterno) END AS autor,
       m.nombre AS materia, g.grado, g.letra
     FROM alumno_eventos e
     LEFT JOIN personal p ON p.id = e.personal_id
     LEFT JOIN asignaciones s ON s.id = e.asignacion_id
     LEFT JOIN materias m ON m.id = s.materia_id
     LEFT JOIN grupos g ON g.id = e.grupo_id
     WHERE e.alumno_id = $1 AND ($2::int IS NULL OR e.personal_id = $2)
       AND ($4::bigint IS NULL OR e.id < $4)
     ORDER BY e.id DESC LIMIT $3`,
    [alumnoId, personalId, limite, antesDe]
  );
  return rows;
}

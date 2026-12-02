import { pool } from '../db/index.js';

// Evaluación continua de una clase (asignación): promedio por rubro y final
// ponderado, con la asistencia como respaldo (no suma a la calificación).

export const RUBROS = ['participacion', 'tarea', 'trabajo', 'examen'];
export const PONDERACION_INICIAL = { participacion: 10, tarea: 20, trabajo: 30, examen: 40 };

export async function ponderacionesDe(asignacionId, db = pool) {
  const { rows } = await db.query('SELECT rubro, porcentaje FROM ponderaciones WHERE asignacion_id = $1', [asignacionId]);
  if (!rows.length) return { ...PONDERACION_INICIAL };
  const p = Object.fromEntries(RUBROS.map((r) => [r, 0]));
  for (const r of rows) p[r.rubro] = r.porcentaje;
  return p;
}

// Periodos del ciclo de la asignación, y el que contiene `fecha` (o null).
export async function periodosDe(asignacionId) {
  const { rows } = await pool.query(
    `SELECT p.id, p.nombre, to_char(p.inicio, 'YYYY-MM-DD') AS inicio, to_char(p.fin, 'YYYY-MM-DD') AS fin
     FROM asignaciones s JOIN grupos g ON g.id = s.grupo_id
     JOIN periodos p ON p.ciclo_id = g.ciclo_id
     WHERE s.id = $1 ORDER BY p.inicio, p.orden`, [asignacionId]);
  return rows;
}

const redondea = (n) => (n == null ? null : Math.round(n * 10) / 10);

/**
 * Calcula la evaluación de todos los alumnos de la asignación entre `desde`
 * y `hasta` (AAAA-MM-DD, ambos opcionales). Si se da `alumnoId`, solo ese.
 */
export async function evaluacionClase(asignacionId, { desde = null, hasta = null, alumnoId = null } = {}) {
  const pond = await ponderacionesDe(asignacionId);
  const rango = [asignacionId, desde, hasta];
  const [alumnos, sesiones, actividades] = await Promise.all([
    pool.query(
      `SELECT a.id, a.matricula, a.apellido_paterno, a.apellido_materno, a.nombres
       FROM asignaciones s JOIN inscripciones i ON i.grupo_id = s.grupo_id
       JOIN alumnos a ON a.id = i.alumno_id AND a.estatus = 'activo'
       WHERE s.id = $1 ORDER BY a.apellido_paterno, a.apellido_materno, a.nombres`, [asignacionId]),
    pool.query(
      `SELECT sa.alumno_id, sa.asistencia, sa.participaciones
       FROM sesiones_clase sc JOIN sesion_alumnos sa ON sa.sesion_id = sc.id
       WHERE sc.asignacion_id = $1 AND ($2::date IS NULL OR sc.fecha >= $2) AND ($3::date IS NULL OR sc.fecha <= $3)`, rango),
    pool.query(
      `SELECT ac.id, ac.tipo, ac.nombre, to_char(ac.fecha, 'YYYY-MM-DD') AS fecha, ac.calificable,
         COALESCE((SELECT json_object_agg(r.alumno_id, json_build_object('entregado', r.entregado, 'calificacion', r.calificacion))
                   FROM actividad_resultados r WHERE r.actividad_id = ac.id), '{}') AS resultados
       FROM actividades ac
       WHERE ac.asignacion_id = $1 AND ($2::date IS NULL OR ac.fecha >= $2) AND ($3::date IS NULL OR ac.fecha <= $3)
       ORDER BY ac.fecha, ac.id`, rango),
  ]);
  const { rows: [{ total_sesiones }] } = await pool.query(
    `SELECT count(*)::int AS total_sesiones FROM sesiones_clase
     WHERE asignacion_id = $1 AND ($2::date IS NULL OR fecha >= $2) AND ($3::date IS NULL OR fecha <= $3)`, rango);

  // Participaciones y asistencia por alumno.
  const part = new Map();
  const asis = new Map();
  for (const s of sesiones.rows) {
    part.set(s.alumno_id, (part.get(s.alumno_id) || 0) + s.participaciones);
    const a = asis.get(s.alumno_id) || { faltas: 0, retardos: 0 };
    if (s.asistencia === 'absent') a.faltas += 1;
    if (s.asistencia === 'late') a.retardos += 1;
    asis.set(s.alumno_id, a);
  }
  // Participación relativa al grupo: quien más participó saca 10.
  const maxPart = Math.max(0, ...part.values());

  const lista = alumnos.rows.filter((a) => !alumnoId || a.id === alumnoId).map((a) => {
    const rubros = {};
    const nPart = part.get(a.id) || 0;
    rubros.participacion = {
      promedio: maxPart > 0 ? redondea((10 * nPart) / maxPart) : null,
      cantidad: nPart,
      maximo_grupo: maxPart,
    };
    for (const tipo of ['tarea', 'trabajo', 'examen']) {
      const detalle = [];
      let suma = 0;
      let n = 0;
      for (const ac of actividades.rows.filter((x) => x.tipo === tipo)) {
        const r = ac.resultados[a.id] || { entregado: false, calificacion: null };
        let valor;
        if (!r.entregado) valor = 0;
        else if (!ac.calificable) valor = 10;
        else valor = r.calificacion == null ? null : Number(r.calificacion); // entregó, falta calificar
        detalle.push({ id: ac.id, nombre: ac.nombre, fecha: ac.fecha, entregado: r.entregado, calificacion: valor });
        if (valor != null) { suma += valor; n += 1; }
      }
      const total = detalle.length;
      rubros[tipo] = {
        promedio: n ? redondea(suma / n) : null,
        entregadas: detalle.filter((d) => d.entregado).length,
        total,
        detalle,
      };
    }
    // Final ponderado: solo cuentan los rubros que tienen algo registrado.
    let acum = 0;
    let pesos = 0;
    for (const r of RUBROS) {
      if (rubros[r].promedio == null || !pond[r]) continue;
      acum += rubros[r].promedio * pond[r];
      pesos += pond[r];
    }
    const as = asis.get(a.id) || { faltas: 0, retardos: 0 };
    return {
      alumno_id: a.id,
      matricula: a.matricula,
      nombre: `${a.apellido_paterno} ${a.apellido_materno}`.trim() + `, ${a.nombres}`,
      final: pesos ? redondea(acum / pesos) : null,
      rubros,
      asistencia: {
        clases: total_sesiones,
        faltas: as.faltas,
        retardos: as.retardos,
        porcentaje: total_sesiones ? Math.round((100 * (total_sesiones - as.faltas)) / total_sesiones) : null,
      },
    };
  });
  return { ponderaciones: pond, desde, hasta, total_sesiones, alumnos: lista };
}

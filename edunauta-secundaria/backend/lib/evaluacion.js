import { pool } from '../db/index.js';
import { hoyCdmx } from './perfil.js';

// Evaluación continua de una clase (asignación): promedio por criterio y final
// ponderado, con la asistencia como respaldo (no suma a la calificación).
// Los criterios los define el docente (nombre + porcentaje, suman 100).

export const CRITERIOS_INICIALES = [
  { nombre: 'Participaciones', porcentaje: 10, fuente: 'participacion' },
  { nombre: 'Tareas', porcentaje: 20, fuente: 'actividades' },
  { nombre: 'Trabajos en clase', porcentaje: 30, fuente: 'actividades' },
  { nombre: 'Exámenes', porcentaje: 40, fuente: 'actividades' },
];

// Criterios de la clase; si aún no tiene, se crean los iniciales para que el
// docente los ajuste.
export async function criteriosDe(asignacionId) {
  const q = () => pool.query(
    `SELECT id, nombre, porcentaje, fuente FROM criterios WHERE asignacion_id = $1 ORDER BY orden, id`, [asignacionId]);
  let { rows } = await q();
  if (!rows.length) {
    // Candado por clase: dos pantallas que cargan a la vez no duplican los criterios.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(4207, $1)', [asignacionId]);
      await client.query(
        `INSERT INTO criterios (asignacion_id, nombre, porcentaje, fuente, orden)
         SELECT $1, x.nombre, x.porcentaje, x.fuente, x.orden
         FROM jsonb_to_recordset($2::jsonb) AS x(nombre text, porcentaje int, fuente text, orden int)
         WHERE NOT EXISTS (SELECT 1 FROM criterios WHERE asignacion_id = $1)`,
        [asignacionId, JSON.stringify(CRITERIOS_INICIALES.map((c, i) => ({ ...c, orden: i + 1 })))]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    ({ rows } = await q());
  }
  return rows;
}

// Periodos del ciclo de la asignación.
export async function periodosDe(asignacionId) {
  const { rows } = await pool.query(
    `SELECT p.id, p.nombre, to_char(p.inicio, 'YYYY-MM-DD') AS inicio, to_char(p.fin, 'YYYY-MM-DD') AS fin,
       to_char(COALESCE(p.entrega, p.fin), 'YYYY-MM-DD') AS entrega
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
export async function evaluacionClase(asignacionId, { desde = null, hasta = null, alumnoId = null, periodoId = 0 } = {}) {
  const criterios = await criteriosDe(asignacionId);
  // Ajustes manuales del docente: "alumno:criterio" -> valor (criterio 0 = final).
  const { rows: filasAjuste } = await pool.query(
    `SELECT alumno_id, criterio_id, valor::float AS valor FROM ajustes_promedio
     WHERE asignacion_id = $1 AND periodo_id = $2`, [asignacionId, periodoId || 0]);
  const ajustes = new Map(filasAjuste.map((x) => [`${x.alumno_id}:${x.criterio_id}`, x.valor]));
  const rango = [asignacionId, desde, hasta];
  const [alumnos, sesiones, actividades, totales] = await Promise.all([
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
      `SELECT ac.id, ac.criterio_id, ac.nombre, to_char(ac.fecha, 'YYYY-MM-DD') AS fecha, ac.calificable,
         COALESCE((SELECT json_object_agg(r.alumno_id, json_build_object('entregado', r.entregado, 'calificacion', r.calificacion))
                   FROM actividad_resultados r WHERE r.actividad_id = ac.id), '{}') AS resultados
       FROM actividades ac
       WHERE ac.asignacion_id = $1 AND ($2::date IS NULL OR ac.fecha >= $2) AND ($3::date IS NULL OR ac.fecha <= $3)
       ORDER BY ac.fecha, ac.id`, rango),
    pool.query(
      `SELECT count(*)::int AS total_sesiones FROM sesiones_clase
       WHERE asignacion_id = $1 AND ($2::date IS NULL OR fecha >= $2) AND ($3::date IS NULL OR fecha <= $3)`, rango),
  ]);
  const { total_sesiones } = totales.rows[0];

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
    const rubros = criterios.map((cr) => {
      const detalle = [];
      let suma = 0;
      let n = 0;
      // Las participaciones de la lista valen, juntas, como una actividad más.
      let deLista = null;
      if (cr.fuente === 'participacion') {
        const cantidad = part.get(a.id) || 0;
        const lista = maxPart > 0 ? (10 * cantidad) / maxPart : null;
        deLista = { cantidad, maximo_grupo: maxPart, lista: redondea(lista) };
        if (lista != null) { suma += lista; n += 1; }
      }
      for (const ac of actividades.rows.filter((x) => x.criterio_id === cr.id)) {
        const r = ac.resultados[a.id] || { entregado: false, calificacion: null };
        let valor;
        if (!r.entregado) valor = 0;
        else if (!ac.calificable) valor = 10;
        else valor = r.calificacion == null ? null : Number(r.calificacion); // entregó, falta calificar
        detalle.push({ id: ac.id, nombre: ac.nombre, fecha: ac.fecha, entregado: r.entregado, calificacion: valor });
        if (valor != null) { suma += valor; n += 1; }
      }
      return {
        criterio_id: cr.id,
        promedio: n ? redondea(suma / n) : null,
        entregadas: detalle.filter((d) => d.entregado).length,
        total: detalle.length,
        detalle,
        ...deLista,
      };
    });
    // El valor que escribe el docente reemplaza al calculado (se conserva este).
    for (const r of rubros) {
      const aj = ajustes.get(`${a.id}:${r.criterio_id}`);
      r.calculado = r.promedio;
      r.ajustado = aj != null;
      if (aj != null) r.promedio = aj;
    }
    // Final ponderado: solo cuentan los criterios que tienen algo registrado.
    let acum = 0;
    let pesos = 0;
    rubros.forEach((r, i) => {
      const pct = criterios[i].porcentaje;
      if (r.promedio == null || !pct) return;
      acum += r.promedio * pct;
      pesos += pct;
    });
    const as = asis.get(a.id) || { faltas: 0, retardos: 0 };
    return {
      alumno_id: a.id,
      matricula: a.matricula,
      nombre: `${a.apellido_paterno} ${a.apellido_materno}`.trim() + `, ${a.nombres}`,
      final: ajustes.get(`${a.id}:0`) ?? (pesos ? redondea(acum / pesos) : null),
      final_calculado: pesos ? redondea(acum / pesos) : null,
      final_ajustado: ajustes.has(`${a.id}:0`),
      rubros,
      asistencia: {
        clases: total_sesiones,
        faltas: as.faltas,
        retardos: as.retardos,
        porcentaje: total_sesiones ? Math.round((100 * (total_sesiones - as.faltas)) / total_sesiones) : null,
      },
    };
  });
  return { criterios, desde, hasta, total_sesiones, alumnos: lista };
}

/**
 * Lo que lleva un alumno en cada clase de un docente: asistencia, cada
 * criterio y el final, del periodo en curso (o de todo el ciclo si no hay).
 */
export async function avanceAlumno(alumnoId, personalId) {
  const { rows } = await pool.query(
    `SELECT s.id, m.nombre AS materia FROM inscripciones i
     JOIN ciclos_escolares c ON c.id = i.ciclo_id AND c.activo
     JOIN asignaciones s ON s.grupo_id = i.grupo_id JOIN materias m ON m.id = s.materia_id
     WHERE i.alumno_id = $1 AND s.personal_id = $2 ORDER BY m.orden, m.nombre`, [alumnoId, personalId]);
  const hoy = hoyCdmx();
  return Promise.all(rows.map(async ({ id, materia }) => {
    const periodo = (await periodosDe(id)).find((p) => p.inicio <= hoy && hoy <= p.fin) || null;
    const ev = await evaluacionClase(id, { desde: periodo?.inicio, hasta: periodo?.fin, periodoId: periodo?.id || 0, alumnoId });
    const a = ev.alumnos[0];
    return {
      asignacion_id: id,
      materia,
      periodo: periodo?.nombre || null,
      final: a?.final ?? null,
      asistencia: a?.asistencia ?? null,
      rubros: ev.criterios.map((cr, i) => ({ nombre: cr.nombre, porcentaje: cr.porcentaje, promedio: a?.rubros[i].promedio ?? null })),
    };
  }));
}

/**
 * Calificaciones que los docentes cerraron y firmaron para un alumno, de
 * todos los ciclos (historial académico del expediente). Con `personalId`,
 * solo las de ese docente.
 */
export async function calificacionesFirmadas(alumnoId, { personalId = null } = {}) {
  const { rows } = await pool.query(
    `SELECT ci.nombre AS ciclo, ci.activo, p.id AS periodo_id, p.nombre AS periodo, to_char(p.inicio, 'YYYY-MM-DD') AS inicio,
       m.nombre AS materia, g.grado, g.letra, c.cerrado_en,
       trim(f.nombres || ' ' || f.apellido_paterno || ' ' || f.apellido_materno) AS firmado_por,
       c.calificaciones->'criterios' AS criterios, al AS alumno
     FROM cierres c
     JOIN periodos p ON p.id = c.periodo_id
     JOIN ciclos_escolares ci ON ci.id = p.ciclo_id
     JOIN asignaciones s ON s.id = c.asignacion_id
     JOIN grupos g ON g.id = s.grupo_id
     JOIN materias m ON m.id = s.materia_id
     LEFT JOIN personal f ON f.id = c.cerrado_por
     CROSS JOIN LATERAL jsonb_array_elements(c.calificaciones->'alumnos') al
     WHERE (al->>'alumno_id')::int = $1 AND ($2::int IS NULL OR s.personal_id = $2)
     ORDER BY ci.anio_inicio DESC, p.inicio, m.orden, m.nombre`, [alumnoId, personalId]);
  return rows.map(({ criterios, alumno, ...r }) => ({
    ...r,
    final: alumno.final,
    final_ajustado: !!alumno.final_ajustado,
    rubros: (criterios || []).map((cr, i) => ({
      nombre: cr.nombre,
      porcentaje: cr.porcentaje,
      promedio: alumno.rubros?.[i]?.promedio ?? null,
    })),
  }));
}

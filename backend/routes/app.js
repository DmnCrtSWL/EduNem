import { Router } from 'express';
import { pool } from '../db/index.js';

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
                     'apellido_paterno', a.apellido_paterno, 'apellido_materno', a.apellido_materno, 'nombres', a.nombres)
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

export default r;

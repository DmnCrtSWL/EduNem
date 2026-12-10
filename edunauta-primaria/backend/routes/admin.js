import { Router } from 'express';
import { pool, tx } from '../db/index.js';
import { parsearLista, claveNombre } from '../lib/nombres.js';
import { hashPassword, validarPassword } from '../lib/auth.js';

const r = Router();

// ─── Utilidades ─────────────────────────────────────────────────────
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (msg) => new HttpError(400, msg);
const notFound = (msg = 'No encontrado') => new HttpError(404, msg);

const txt = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const int = (v) => (Number.isInteger(Number(v)) ? Number(v) : null);

function persona(body) {
  const p = {
    apellido_paterno: txt(body.apellido_paterno),
    apellido_materno: txt(body.apellido_materno),
    nombres: txt(body.nombres),
  };
  if (!p.apellido_paterno) throw bad('El apellido paterno es obligatorio');
  if (!p.nombres) throw bad('El nombre es obligatorio');
  return p;
}

async function cicloActivo(db = pool) {
  const { rows } = await db.query('SELECT * FROM ciclos_escolares WHERE activo LIMIT 1');
  if (!rows[0]) throw bad('No hay ciclo escolar activo');
  return rows[0];
}

// Genera la siguiente matrícula AAAA-NNNN para una generación.
async function nuevaMatricula(db, generacion) {
  const { rows } = await db.query(
    `INSERT INTO matricula_consecutivos (generacion, ultimo) VALUES ($1, 1)
     ON CONFLICT (generacion) DO UPDATE SET ultimo = matricula_consecutivos.ultimo + 1
     RETURNING ultimo`,
    [generacion]
  );
  return `${generacion}-${String(rows[0].ultimo).padStart(4, '0')}`;
}

// Un alumno que en el ciclo que inicia en `anio` cursa `grado` ingresó a 1° en anio - (grado - 1).
const generacionPara = (anioCiclo, grado) => anioCiclo - (grado - 1);

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

// ─── Resumen ────────────────────────────────────────────────────────
r.get('/resumen', wrap(async (_req, res) => {
  const ciclo = await cicloActivo();
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*) FROM personal WHERE activo)::int AS personal,
       (SELECT count(*) FROM alumnos WHERE estatus = 'activo')::int AS alumnos,
       (SELECT count(*) FROM grupos WHERE ciclo_id = $1)::int AS grupos,
       (SELECT count(*) FROM alumnos a WHERE a.estatus = 'activo'
          AND NOT EXISTS (SELECT 1 FROM inscripciones i WHERE i.alumno_id = a.id AND i.ciclo_id = $1))::int AS sin_grupo`,
    [ciclo.id]
  );
  res.json({ ciclo, ...rows[0] });
}));

// ─── Catálogos ──────────────────────────────────────────────────────
r.get('/roles', wrap(async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM roles ORDER BY orden');
  res.json(rows);
}));

r.get('/campos-formativos', wrap(async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM campos_formativos ORDER BY orden');
  res.json(rows);
}));

r.get('/materias', wrap(async (req, res) => {
  const grado = int(req.query.grado);
  const { rows } = await pool.query(
    `SELECT m.*, cf.nombre AS campo_formativo, cf.clave AS campo_clave,
       (SELECT count(*) FROM asignaciones s WHERE s.materia_id = m.id)::int AS clases
     FROM materias m JOIN campos_formativos cf ON cf.id = m.campo_formativo_id
     WHERE ($1::int IS NULL OR m.grado = $1)
     ORDER BY m.grado, cf.orden, m.orden, m.nombre`,
    [grado]
  );
  res.json(rows);
}));

function asignatura(body) {
  const a = {
    nombre: txt(body.nombre),
    clave: txt(body.clave).toUpperCase(),
    grado: int(body.grado),
    campo_formativo_id: int(body.campo_formativo_id),
  };
  if (!a.nombre) throw bad('El nombre es obligatorio');
  if (![1, 2, 3].includes(a.grado)) throw bad('El grado debe ser 1°, 2° o 3°');
  if (!a.campo_formativo_id) throw bad('Elige el campo formativo');
  if (a.clave && !/^[A-Z0-9-]{2,15}$/.test(a.clave)) throw bad('La clave solo admite letras, números y guiones');
  return a;
}

// Clave automática: siglas del nombre + grado (p. ej. "Educación Ambiental" 2° → EA-2).
function claveAuto(nombre, grado) {
  const sig = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .split(/[^A-Z0-9]+/).filter((w) => w.length > 2).map((w) => w.slice(0, 3)).join('').slice(0, 6) || 'MAT';
  return `${sig}-${grado}`;
}

r.post('/materias', wrap(async (req, res) => {
  const a = asignatura(req.body);
  const clave = a.clave || claveAuto(a.nombre, a.grado);
  const { rows } = await pool.query(
    `INSERT INTO materias (clave, nombre, grado, campo_formativo_id, orden)
     VALUES ($1,$2,$3,$4, (SELECT COALESCE(max(orden),0)+1 FROM materias)) RETURNING *`,
    [clave, a.nombre, a.grado, a.campo_formativo_id]);
  res.status(201).json(rows[0]);
}));

r.put('/materias/:id', wrap(async (req, res) => {
  const id = int(req.params.id);
  const a = asignatura(req.body);
  const { rows: [actual] } = await pool.query(
    `SELECT m.grado, (SELECT count(*) FROM asignaciones s WHERE s.materia_id = m.id)::int AS clases
     FROM materias m WHERE m.id = $1`, [id]);
  if (!actual) throw notFound();
  if (actual.clases && actual.grado !== a.grado) throw bad('No se puede cambiar el grado: la usan clases de ese grado');
  const { rows } = await pool.query(
    `UPDATE materias SET nombre=$2, clave=COALESCE(NULLIF($3,''), clave), grado=$4, campo_formativo_id=$5
     WHERE id=$1 RETURNING *`, [id, a.nombre, a.clave, a.grado, a.campo_formativo_id]);
  res.json(rows[0]);
}));

r.delete('/materias/:id', wrap(async (req, res) => {
  const { rows: [m] } = await pool.query(
    `SELECT (SELECT count(*) FROM asignaciones s WHERE s.materia_id = $1)::int AS clases`, [int(req.params.id)]);
  if (m.clases) throw bad(`No se puede eliminar: la llevan ${m.clases} clase(s). Quítala primero de esas clases.`);
  const { rowCount } = await pool.query('DELETE FROM materias WHERE id = $1', [int(req.params.id)]);
  if (!rowCount) throw notFound();
  res.status(204).end();
}));

r.get('/ciclos', wrap(async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM ciclos_escolares ORDER BY anio_inicio DESC');
  res.json(rows);
}));

// ─── Periodos de evaluación del ciclo activo ───────────────────────
// Las fechas salen del calendario oficial de la SEP (calendarioescolar.sep.gob.mx):
// cada periodo termina el día de "Registro de calificaciones". Dirección solo
// puede mover la fecha de entrega (cuándo pide las calificaciones a docentes).
const CALENDARIO_SEP = {
  '2026-2027': [
    { nombre: 'Trimestre 1', inicio: '2026-08-31', fin: '2026-11-13' },
    { nombre: 'Trimestre 2', inicio: '2026-11-16', fin: '2027-03-05' },
    { nombre: 'Trimestre 3', inicio: '2027-03-08', fin: '2027-07-02' },
  ],
};
const fechaISO = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
const PERIODO_COLS = `id, nombre, to_char(inicio, 'YYYY-MM-DD') AS inicio, to_char(fin, 'YYYY-MM-DD') AS fin,
  to_char(COALESCE(entrega, fin), 'YYYY-MM-DD') AS entrega`;

r.get('/periodos', wrap(async (_req, res) => {
  const ciclo = await cicloActivo();
  const { rows } = await pool.query(`SELECT ${PERIODO_COLS} FROM periodos WHERE ciclo_id = $1 ORDER BY inicio`, [ciclo.id]);
  res.json({ ciclo, periodos: rows, calendario_sep: !!CALENDARIO_SEP[ciclo.nombre] });
}));

// Carga los periodos oficiales de la SEP para el ciclo activo.
r.post('/periodos/sep', wrap(async (_req, res) => {
  const ciclo = await cicloActivo();
  const oficiales = CALENDARIO_SEP[ciclo.nombre];
  if (!oficiales) throw bad(`Aún no está cargado el calendario de la SEP para el ciclo ${ciclo.nombre}`);
  await tx(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(4208, $1)', [ciclo.id]);
    const { rows: [n] } = await db.query('SELECT count(*)::int AS n FROM periodos WHERE ciclo_id = $1', [ciclo.id]);
    if (n.n) throw bad('El ciclo ya tiene periodos');
    for (const [i, p] of oficiales.entries()) {
      await db.query('INSERT INTO periodos (ciclo_id, nombre, inicio, fin, orden) VALUES ($1,$2,$3,$4,$5)',
        [ciclo.id, p.nombre, p.inicio, p.fin, i + 1]);
    }
  });
  res.status(201).json({ ok: true });
}));

// Dirección fija cuándo pide las calificaciones: dentro del periodo y a más
// tardar el registro oficial de la SEP.
r.put('/periodos/:id/entrega', wrap(async (req, res) => {
  const ciclo = await cicloActivo();
  const { rows: [p] } = await pool.query(`SELECT ${PERIODO_COLS} FROM periodos WHERE id = $1 AND ciclo_id = $2`, [int(req.params.id), ciclo.id]);
  if (!p) throw notFound();
  const entrega = fechaISO(req.body.entrega);
  if (!entrega) throw bad('Indica la fecha de entrega');
  if (entrega > p.fin) throw bad('La entrega no puede ser después del registro oficial de la SEP');
  if (entrega < p.inicio) throw bad('La entrega no puede ser antes de que empiece el periodo');
  const { rows } = await pool.query(
    `UPDATE periodos SET entrega = NULLIF($2::date, fin) WHERE id = $1 RETURNING ${PERIODO_COLS}`, [p.id, entrega]);
  res.json(rows[0]);
}));

// ─── Cierres de calificaciones ─────────────────────────────────────
// Qué clases ya cerraron y firmaron el periodo.
r.get('/periodos/:id/cierres', wrap(async (req, res) => {
  const ciclo = await cicloActivo();
  const { rows: [periodo] } = await pool.query(`SELECT ${PERIODO_COLS} FROM periodos WHERE id = $1 AND ciclo_id = $2`, [int(req.params.id), ciclo.id]);
  if (!periodo) throw notFound();
  const { rows } = await pool.query(
    `SELECT s.id AS asignacion_id, g.grado, g.letra, m.nombre AS materia,
       trim(p.nombres || ' ' || p.apellido_paterno || ' ' || p.apellido_materno) AS docente,
       c.cerrado_en, trim(f.nombres || ' ' || f.apellido_paterno || ' ' || f.apellido_materno) AS cerrado_por,
       c.calificaciones
     FROM asignaciones s JOIN grupos g ON g.id = s.grupo_id AND g.ciclo_id = $2
     JOIN materias m ON m.id = s.materia_id
     LEFT JOIN personal p ON p.id = s.personal_id
     LEFT JOIN cierres c ON c.asignacion_id = s.id AND c.periodo_id = $1
     LEFT JOIN personal f ON f.id = c.cerrado_por
     WHERE s.personal_id IS NOT NULL
     ORDER BY g.grado, g.letra, m.nombre`, [periodo.id, ciclo.id]);
  res.json({ periodo, clases: rows });
}));

// Reabrir: el docente vuelve a poder editar; la copia firmada se descarta.
r.delete('/periodos/:id/cierres/:asignacion', wrap(async (req, res) => {
  const { rowCount } = await pool.query(
    'DELETE FROM cierres WHERE periodo_id = $1 AND asignacion_id = $2', [int(req.params.id), int(req.params.asignacion)]);
  if (!rowCount) throw notFound('Ese periodo no estaba cerrado');
  res.status(204).end();
}));


// ─── Personal ───────────────────────────────────────────────────────
// Cada persona tiene una cuenta (tabla usuarios) cuyo usuario es su correo.
// Con ella entra al admin (Dirección/Subdirección) o a la app (Docentes).
const PERSONAL_SELECT = `
  SELECT p.*,
    COALESCE(json_agg(json_build_object('id', r.id, 'clave', r.clave, 'nombre', r.nombre) ORDER BY r.orden)
      FILTER (WHERE r.id IS NOT NULL), '[]') AS roles
  FROM personal p
  LEFT JOIN personal_roles pr ON pr.personal_id = p.id
  LEFT JOIN roles r ON r.id = pr.rol_id`;

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function contacto(body) {
  const correo = txt(body.correo).toLowerCase();
  const telefono = txt(body.telefono);
  if (!CORREO_RE.test(correo)) throw bad('Escribe un correo válido');
  if (telefono && !/^[\d\s()+-]{7,20}$/.test(telefono)) throw bad('El teléfono no es válido');
  return { correo, telefono };
}

function passwordNueva(body, obligatoria) {
  const { password, password_confirmacion: conf } = body;
  if (!password && !obligatoria) return null;
  const err = validarPassword(password);
  if (err) throw bad(err);
  if (password !== conf) throw bad('Las contraseñas no coinciden');
  return password;
}

// Matrícula de personal PER-AAAA-NNNN (año de alta + consecutivo).
async function nuevaMatriculaPersonal(db) {
  const anio = new Date().getFullYear();
  const { rows } = await db.query(
    `INSERT INTO personal_consecutivos (anio, ultimo) VALUES ($1, 1)
     ON CONFLICT (anio) DO UPDATE SET ultimo = personal_consecutivos.ultimo + 1 RETURNING ultimo`, [anio]);
  return `PER-${anio}-${String(rows[0].ultimo).padStart(4, '0')}`;
}

async function guardarRoles(db, personalId, roles) {
  if (!Array.isArray(roles)) return;
  await db.query('DELETE FROM personal_roles WHERE personal_id = $1', [personalId]);
  const ids = roles.map(int).filter((x) => x !== null);
  if (ids.length) {
    await db.query(
      'INSERT INTO personal_roles (personal_id, rol_id) SELECT $1, unnest($2::int[])',
      [personalId, ids]
    );
  }
}

const unPersonal = async (id) =>
  (await pool.query(`${PERSONAL_SELECT} WHERE p.id = $1 GROUP BY p.id`, [id])).rows[0];

r.get('/personal', wrap(async (req, res) => {
  const rol = txt(req.query.rol);
  const { rows } = await pool.query(
    `${PERSONAL_SELECT}
     WHERE ($1 = '' OR EXISTS (SELECT 1 FROM personal_roles x JOIN roles y ON y.id = x.rol_id
                               WHERE x.personal_id = p.id AND y.clave = $1))
     GROUP BY p.id
     ORDER BY p.apellido_paterno, p.apellido_materno, p.nombres`,
    [rol]
  );
  res.json(rows);
}));

r.post('/personal', wrap(async (req, res) => {
  const p = persona(req.body);
  const c = contacto(req.body);
  const password = passwordNueva(req.body, true);
  const hash = await hashPassword(password);
  const id = await tx(async (db) => {
    const matricula = await nuevaMatriculaPersonal(db);
    const { rows } = await db.query(
      `INSERT INTO personal (matricula, apellido_paterno, apellido_materno, nombres, correo, telefono, acceso_admin)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [matricula, p.apellido_paterno, p.apellido_materno, p.nombres, c.correo, c.telefono, req.body.acceso_admin === true]
    );
    await db.query('INSERT INTO usuarios (usuario, password_hash, personal_id) VALUES ($1,$2,$3)', [c.correo, hash, rows[0].id]);
    await guardarRoles(db, rows[0].id, req.body.roles || []);
    return rows[0].id;
  });
  res.status(201).json(await unPersonal(id));
}));

r.put('/personal/:id', wrap(async (req, res) => {
  const id = int(req.params.id);
  const p = persona(req.body);
  const c = contacto(req.body);
  const password = passwordNueva(req.body, false);
  const hash = password ? await hashPassword(password) : null;
  await tx(async (db) => {
    const { rowCount } = await db.query(
      `UPDATE personal SET apellido_paterno=$2, apellido_materno=$3, nombres=$4, correo=$5, telefono=$6,
         activo = COALESCE($7, activo), acceso_admin = $8, actualizado_en = now() WHERE id = $1`,
      [id, p.apellido_paterno, p.apellido_materno, p.nombres, c.correo, c.telefono, req.body.activo ?? null, req.body.acceso_admin === true]
    );
    if (!rowCount) throw notFound();
    const { rows: [u] } = await db.query('SELECT id FROM usuarios WHERE personal_id = $1', [id]);
    if (u) {
      // Cambiar la contraseña cierra las sesiones abiertas de esa persona.
      await db.query(
        `UPDATE usuarios SET usuario = $2, password_hash = COALESCE($3, password_hash),
           sesion_version = sesion_version + CASE WHEN $3::text IS NULL THEN 0 ELSE 1 END
         WHERE id = $1`, [u.id, c.correo, hash]);
    } else {
      if (!hash) throw bad('Esta persona aún no tiene contraseña: asígnale una');
      await db.query('INSERT INTO usuarios (usuario, password_hash, personal_id) VALUES ($1,$2,$3)', [c.correo, hash, id]);
    }
    await guardarRoles(db, id, req.body.roles);
  });
  res.json(await unPersonal(id));
}));

r.delete('/personal/:id', wrap(async (req, res) => {
  const id = int(req.params.id);
  if (req.usuario?.personal_id === id) throw bad('No puedes eliminar tu propia cuenta');
  const { rowCount } = await pool.query('DELETE FROM personal WHERE id = $1', [id]);
  if (!rowCount) throw notFound();
  res.status(204).end();
}));

// ─── Alumnos (matrícula) ────────────────────────────────────────────
const ALUMNO_SELECT = `
  SELECT a.*, g.id AS grupo_id, g.grado, g.letra
  FROM alumnos a
  LEFT JOIN inscripciones i ON i.alumno_id = a.id AND i.ciclo_id = $1
  LEFT JOIN grupos g ON g.id = i.grupo_id`;

r.get('/alumnos', wrap(async (req, res) => {
  const ciclo = await cicloActivo();
  const q = `%${txt(req.query.q)}%`;
  const generacion = int(req.query.generacion);
  const sinGrupo = req.query.sin_grupo === '1';
  const { rows } = await pool.query(
    `${ALUMNO_SELECT}
     WHERE (a.matricula ILIKE $2 OR (a.apellido_paterno || ' ' || a.apellido_materno || ' ' || a.nombres) ILIKE $2)
       AND ($3::int IS NULL OR a.generacion = $3)
       AND (NOT $4 OR i.id IS NULL)
     ORDER BY a.apellido_paterno, a.apellido_materno, a.nombres
     LIMIT 1000`,
    [ciclo.id, q, generacion, sinGrupo]
  );
  res.json(rows);
}));

r.get('/alumnos/:id', wrap(async (req, res) => {
  const id = int(req.params.id);
  const { rows } = await pool.query('SELECT * FROM alumnos WHERE id = $1', [id]);
  if (!rows[0]) throw notFound();
  const hist = await pool.query(
    `SELECT c.nombre AS ciclo, g.id AS grupo_id, g.grado, g.letra
     FROM inscripciones i JOIN grupos g ON g.id = i.grupo_id JOIN ciclos_escolares c ON c.id = i.ciclo_id
     WHERE i.alumno_id = $1 ORDER BY c.anio_inicio`,
    [id]
  );
  res.json({ ...rows[0], historial: hist.rows });
}));

r.post('/alumnos', wrap(async (req, res) => {
  const p = persona(req.body);
  const ciclo = await cicloActivo();
  const grupoId = int(req.body.grupo_id);
  const alumno = await tx(async (db) => {
    let generacion = int(req.body.generacion);
    let grupo = null;
    if (grupoId) {
      ({ rows: [grupo] } = await db.query('SELECT * FROM grupos WHERE id = $1 AND ciclo_id = $2', [grupoId, ciclo.id]));
      if (!grupo) throw bad('El grupo no existe en el ciclo activo');
      generacion = generacionPara(ciclo.anio_inicio, grupo.grado);
    }
    if (!generacion) generacion = ciclo.anio_inicio;
    const matricula = await nuevaMatricula(db, generacion);
    const { rows } = await db.query(
      `INSERT INTO alumnos (matricula, generacion, apellido_paterno, apellido_materno, nombres)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [matricula, generacion, p.apellido_paterno, p.apellido_materno, p.nombres]
    );
    if (grupo) {
      await db.query('INSERT INTO inscripciones (alumno_id, grupo_id, ciclo_id) VALUES ($1,$2,$3)', [rows[0].id, grupo.id, ciclo.id]);
    }
    return rows[0];
  });
  res.status(201).json(alumno);
}));

r.put('/alumnos/:id', wrap(async (req, res) => {
  const p = persona(req.body);
  const estatus = ['activo', 'baja', 'egresado'].includes(req.body.estatus) ? req.body.estatus : null;
  const { rows } = await pool.query(
    `UPDATE alumnos SET apellido_paterno=$2, apellido_materno=$3, nombres=$4,
       estatus = COALESCE($5, estatus), actualizado_en = now() WHERE id = $1 RETURNING *`,
    [int(req.params.id), p.apellido_paterno, p.apellido_materno, p.nombres, estatus]
  );
  if (!rows[0]) throw notFound();
  res.json(rows[0]);
}));

r.delete('/alumnos/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM alumnos WHERE id = $1', [int(req.params.id)]);
  if (!rowCount) throw notFound();
  res.status(204).end();
}));

// ─── Clases (grupos) ────────────────────────────────────────────────
r.get('/grupos', wrap(async (req, res) => {
  const ciclo = req.query.ciclo_id ? { id: int(req.query.ciclo_id) } : await cicloActivo();
  const { rows } = await pool.query(
    `SELECT g.*,
       (SELECT count(*) FROM inscripciones i JOIN alumnos a ON a.id = i.alumno_id
         WHERE i.grupo_id = g.id AND a.estatus = 'activo')::int AS total_alumnos,
       (SELECT count(*) FROM asignaciones s WHERE s.grupo_id = g.id AND s.personal_id IS NOT NULL)::int AS materias_asignadas,
       (SELECT count(*) FROM asignaciones s WHERE s.grupo_id = g.id)::int AS materias_total
     FROM grupos g WHERE g.ciclo_id = $1 ORDER BY g.grado, g.letra`,
    [ciclo.id]
  );
  res.json(rows);
}));

r.post('/grupos', wrap(async (req, res) => {
  const ciclo = await cicloActivo();
  const grado = int(req.body.grado);
  const letra = txt(req.body.letra).toUpperCase();
  if (![1, 2, 3].includes(grado)) throw bad('El grado debe ser 1°, 2° o 3°');
  if (!/^[A-Z]$/.test(letra)) throw bad('El grupo debe ser una letra (A, B, C…)');
  const { rows } = await pool.query(
    `INSERT INTO grupos (ciclo_id, grado, letra, aula) VALUES ($1,$2,$3,$4)
     ON CONFLICT (ciclo_id, grado, letra) DO NOTHING RETURNING *`,
    [ciclo.id, grado, letra, txt(req.body.aula)]
  );
  if (!rows[0]) throw bad(`Ya existe el grupo ${grado}°${letra} en este ciclo`);
  res.status(201).json(rows[0]);
}));

r.put('/grupos/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'UPDATE grupos SET aula = $2 WHERE id = $1 RETURNING *',
    [int(req.params.id), txt(req.body.aula)]
  );
  if (!rows[0]) throw notFound();
  res.json(rows[0]);
}));

r.delete('/grupos/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM grupos WHERE id = $1', [int(req.params.id)]);
  if (!rowCount) throw notFound();
  res.status(204).end();
}));

r.get('/grupos/:id', wrap(async (req, res) => {
  const id = int(req.params.id);
  const { rows: [grupo] } = await pool.query(
    `SELECT g.*, c.nombre AS ciclo, c.anio_inicio FROM grupos g
     JOIN ciclos_escolares c ON c.id = g.ciclo_id WHERE g.id = $1`, [id]);
  if (!grupo) throw notFound();
  const alumnos = await pool.query(
    `SELECT a.* FROM inscripciones i JOIN alumnos a ON a.id = i.alumno_id
     WHERE i.grupo_id = $1 ORDER BY a.apellido_paterno, a.apellido_materno, a.nombres`, [id]);
  const materias = await pool.query(
    `SELECT m.id AS materia_id, m.nombre, m.clave, cf.nombre AS campo_formativo,
       s.id AS asignacion_id, s.personal_id,
       CASE WHEN p.id IS NULL THEN NULL
            ELSE trim(p.nombres || ' ' || p.apellido_paterno || ' ' || p.apellido_materno) END AS docente,
       COALESCE((SELECT json_agg(json_build_object('dia', h.dia, 'inicio', to_char(h.inicio,'HH24:MI'), 'fin', to_char(h.fin,'HH24:MI'))
                 ORDER BY h.dia, h.inicio) FROM horarios h WHERE h.asignacion_id = s.id), '[]') AS horario
     FROM asignaciones s
     JOIN materias m ON m.id = s.materia_id
     JOIN campos_formativos cf ON cf.id = m.campo_formativo_id
     LEFT JOIN personal p ON p.id = s.personal_id
     WHERE s.grupo_id = $1 ORDER BY cf.orden, m.orden`, [id]);
  // Materias del plan de estudios de ese grado que la clase aún no tiene.
  const disponibles = await pool.query(
    `SELECT m.id, m.nombre, m.clave, cf.nombre AS campo_formativo FROM materias m
     JOIN campos_formativos cf ON cf.id = m.campo_formativo_id
     WHERE m.grado = $2 AND NOT EXISTS (SELECT 1 FROM asignaciones s WHERE s.grupo_id = $1 AND s.materia_id = m.id)
     ORDER BY cf.orden, m.orden`, [id, grupo.grado]);
  res.json({
    ...grupo,
    generacion: generacionPara(grupo.anio_inicio, grupo.grado),
    alumnos: alumnos.rows.map((a, i) => ({ ...a, numero_lista: i + 1 })),
    materias: materias.rows,
    materias_disponibles: disponibles.rows,
  });
}));

// Inscribe alumnos existentes en el grupo (los mueve si ya estaban en otro grupo del ciclo).
r.post('/grupos/:id/alumnos', wrap(async (req, res) => {
  const id = int(req.params.id);
  const ids = (req.body.alumno_ids || []).map(int).filter(Boolean);
  if (!ids.length) throw bad('Selecciona al menos un alumno');
  const n = await tx(async (db) => {
    const { rows: [g] } = await db.query('SELECT * FROM grupos WHERE id = $1', [id]);
    if (!g) throw notFound();
    const { rowCount } = await db.query(
      `INSERT INTO inscripciones (alumno_id, grupo_id, ciclo_id)
       SELECT unnest($1::int[]), $2, $3
       ON CONFLICT (alumno_id, ciclo_id) DO UPDATE SET grupo_id = EXCLUDED.grupo_id`,
      [ids, g.id, g.ciclo_id]
    );
    return rowCount;
  });
  res.json({ inscritos: n });
}));

r.delete('/grupos/:id/alumnos/:alumnoId', wrap(async (req, res) => {
  await pool.query('DELETE FROM inscripciones WHERE grupo_id = $1 AND alumno_id = $2',
    [int(req.params.id), int(req.params.alumnoId)]);
  res.status(204).end();
}));

// Importa una lista pegada (o un CSV). Con confirmar=false solo devuelve la vista previa.
r.post('/grupos/:id/importar', wrap(async (req, res) => {
  const id = int(req.params.id);
  const confirmar = req.body.confirmar === true;
  const filas = parsearLista(req.body.texto);
  if (!filas.length) throw bad('La lista está vacía');

  const resultado = await tx(async (db) => {
    const { rows: [g] } = await db.query(
      `SELECT g.*, c.anio_inicio FROM grupos g JOIN ciclos_escolares c ON c.id = g.ciclo_id WHERE g.id = $1`, [id]);
    if (!g) throw notFound();
    const generacion = generacionPara(g.anio_inicio, g.grado);

    // Alumnos existentes con su grupo en este ciclo, indexados por nombre normalizado.
    const { rows: existentes } = await db.query(
      `SELECT a.*, i.grupo_id, gg.grado AS g_grado, gg.letra AS g_letra FROM alumnos a
       LEFT JOIN inscripciones i ON i.alumno_id = a.id AND i.ciclo_id = $1
       LEFT JOIN grupos gg ON gg.id = i.grupo_id
       WHERE a.estatus = 'activo'`, [g.ciclo_id]);
    const porNombre = new Map(existentes.map((a) => [claveNombre(a), a]));

    const vistos = new Set();
    const filasOut = [];
    for (const { linea, alumno } of filas) {
      if (!alumno) { filasOut.push({ linea, estado: 'invalida' }); continue; }
      const clave = claveNombre(alumno);
      if (vistos.has(clave)) { filasOut.push({ linea, ...alumno, estado: 'duplicada' }); continue; }
      vistos.add(clave);
      const ex = porNombre.get(clave);
      if (ex?.grupo_id === g.id) { filasOut.push({ linea, ...alumno, matricula: ex.matricula, estado: 'ya_inscrito' }); continue; }
      if (ex?.grupo_id) {
        filasOut.push({ linea, ...alumno, matricula: ex.matricula, estado: 'en_otro_grupo', otro_grupo: `${ex.g_grado}°${ex.g_letra}` });
        continue;
      }
      if (ex) {
        if (confirmar) await db.query('INSERT INTO inscripciones (alumno_id, grupo_id, ciclo_id) VALUES ($1,$2,$3)', [ex.id, g.id, g.ciclo_id]);
        filasOut.push({ linea, ...alumno, matricula: ex.matricula, estado: 'existente' });
        continue;
      }
      let matricula = null;
      if (confirmar) {
        matricula = await nuevaMatricula(db, generacion);
        const { rows: [nuevo] } = await db.query(
          `INSERT INTO alumnos (matricula, generacion, apellido_paterno, apellido_materno, nombres)
           VALUES ($1,$2,$3,$4,$5) RETURNING id`,
          [matricula, generacion, alumno.apellido_paterno, alumno.apellido_materno, alumno.nombres]);
        await db.query('INSERT INTO inscripciones (alumno_id, grupo_id, ciclo_id) VALUES ($1,$2,$3)', [nuevo.id, g.id, g.ciclo_id]);
      }
      filasOut.push({ linea, ...alumno, matricula, estado: 'nuevo' });
    }
    return { generacion, confirmado: confirmar, filas: filasOut };
  });
  res.json(resultado);
}));

// Asigna (o quita, con personal_id null) el docente de una materia de la clase.
r.put('/grupos/:id/materias/:materiaId', wrap(async (req, res) => {
  const grupoId = int(req.params.id);
  const materiaId = int(req.params.materiaId);
  const personalId = req.body.personal_id == null ? null : int(req.body.personal_id);
  const { rows: [a] } = await pool.query(
    'SELECT * FROM asignaciones WHERE grupo_id = $1 AND materia_id = $2', [grupoId, materiaId]);
  if (!a) throw bad('Primero agrega esa materia a la clase');
  if (personalId) {
    const { rows: [doc] } = await pool.query(
      `SELECT 1 FROM personal_roles pr JOIN roles r ON r.id = pr.rol_id
       WHERE pr.personal_id = $1 AND r.clave = 'docente'`, [personalId]);
    if (!doc) throw bad('Esa persona no tiene el rol Docente');
    const { rows: [choque] } = await pool.query(
      `SELECT m.nombre, g.grado, g.letra, h2.dia, to_char(h2.inicio,'HH24:MI') AS inicio
       FROM horarios h1
       JOIN horarios h2 ON h2.dia = h1.dia AND h2.inicio < h1.fin AND h2.fin > h1.inicio
       JOIN asignaciones s ON s.id = h2.asignacion_id
       JOIN materias m ON m.id = s.materia_id JOIN grupos g ON g.id = s.grupo_id
       WHERE h1.asignacion_id = $1 AND s.id <> $1 AND s.personal_id = $2 LIMIT 1`, [a.id, personalId]);
    if (choque) throw bad(`Choca con su clase de ${choque.nombre} en ${choque.grado}°${choque.letra} (${DIAS_TXT[choque.dia]} ${choque.inicio})`);
  }
  const { rows } = await pool.query(
    'UPDATE asignaciones SET personal_id = $2 WHERE id = $1 RETURNING *', [a.id, personalId]);
  res.json(rows[0]);
}));

// Agrega materias del plan de estudios a la clase (sin docente todavía).
r.post('/grupos/:id/materias', wrap(async (req, res) => {
  const grupoId = int(req.params.id);
  const ids = (req.body.materia_ids || []).map(int).filter(Boolean);
  if (!ids.length) throw bad('Elige al menos una materia');
  const { rowCount } = await pool.query(
    `INSERT INTO asignaciones (grupo_id, materia_id)
     SELECT g.id, m.id FROM grupos g JOIN materias m ON m.grado = g.grado
     WHERE g.id = $1 AND m.id = ANY($2::int[])
     ON CONFLICT (grupo_id, materia_id) DO NOTHING`, [grupoId, ids]);
  res.json({ agregadas: rowCount });
}));

// Quita una materia de la clase (y su docente y horario).
r.delete('/grupos/:id/materias/:materiaId', wrap(async (req, res) => {
  await pool.query('DELETE FROM asignaciones WHERE grupo_id = $1 AND materia_id = $2',
    [int(req.params.id), int(req.params.materiaId)]);
  res.status(204).end();
}));

const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DIAS_TXT = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes'];

// Reemplaza el horario de una materia de la clase. Revisa que no choque con
// otra materia del mismo grupo ni con otra clase del mismo docente.
r.put('/asignaciones/:id/horario', wrap(async (req, res) => {
  const id = int(req.params.id);
  const bloques = (req.body.bloques || []).map((b) => ({ dia: int(b.dia), inicio: txt(b.inicio), fin: txt(b.fin) }));
  for (const b of bloques) {
    if (!(b.dia >= 1 && b.dia <= 5)) throw bad('El día debe ser de lunes a viernes');
    if (!HORA_RE.test(b.inicio) || !HORA_RE.test(b.fin)) throw bad('Las horas deben tener formato HH:MM');
    if (b.fin <= b.inicio) throw bad(`El ${DIAS_TXT[b.dia]}: la hora de fin debe ser después del inicio`);
  }
  await tx(async (db) => {
    const { rows: [a] } = await db.query('SELECT * FROM asignaciones WHERE id = $1', [id]);
    if (!a) throw notFound();
    for (const b of bloques) {
      const { rows: [choque] } = await db.query(
        `SELECT m.nombre, g.grado, g.letra, (s.grupo_id = $2) AS mismo_grupo
         FROM horarios h JOIN asignaciones s ON s.id = h.asignacion_id
         JOIN materias m ON m.id = s.materia_id JOIN grupos g ON g.id = s.grupo_id
         WHERE s.id <> $1 AND h.dia = $4 AND h.inicio < $6::time AND h.fin > $5::time
           AND (s.grupo_id = $2 OR ($3::int IS NOT NULL AND s.personal_id = $3))
           AND g.ciclo_id = (SELECT ciclo_id FROM grupos WHERE id = $2)
         LIMIT 1`,
        [id, a.grupo_id, a.personal_id, b.dia, b.inicio, b.fin]);
      if (choque) {
        throw bad(choque.mismo_grupo
          ? `El ${DIAS_TXT[b.dia]} ${b.inicio} choca con ${choque.nombre} en este grupo`
          : `El ${DIAS_TXT[b.dia]} ${b.inicio} el docente ya da ${choque.nombre} en ${choque.grado}°${choque.letra}`);
      }
    }
    await db.query('DELETE FROM horarios WHERE asignacion_id = $1', [id]);
    for (const b of bloques) {
      await db.query('INSERT INTO horarios (asignacion_id, dia, inicio, fin) VALUES ($1,$2,$3,$4)', [id, b.dia, b.inicio, b.fin]);
    }
  });
  res.json({ ok: true });
}));

// ─── Errores ────────────────────────────────────────────────────────
r.use((err, _req, res, _next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.code === '23505') {
    const c = err.constraint || '';
    const msg = /correo|usuario/.test(c) ? 'Ese correo ya está registrado' : /materias_clave/.test(c) ? 'Ya existe una asignatura con esa clave' : 'Ya existe un registro con esos datos';
    return res.status(409).json({ error: msg });
  }
  if (err.code === '23503') return res.status(409).json({ error: 'El registro está en uso y no se puede borrar' });
  console.error(err);
  res.status(500).json({ error: 'Error del servidor' });
});

export default r;

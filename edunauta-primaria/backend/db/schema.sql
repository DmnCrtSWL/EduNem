-- Esquema de control escolar (secundaria, Plan de Estudios 2022 / NEM).
-- Idempotente: se ejecuta en cada arranque del backend.

-- ─── Personal y roles ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
  id        serial PRIMARY KEY,
  clave     text NOT NULL UNIQUE,          -- direccion, subdireccion, docente…
  nombre    text NOT NULL,
  orden     smallint NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS personal (
  id                serial PRIMARY KEY,
  apellido_paterno  text NOT NULL,
  apellido_materno  text NOT NULL DEFAULT '',
  nombres           text NOT NULL,
  activo            boolean NOT NULL DEFAULT true,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  actualizado_en    timestamptz NOT NULL DEFAULT now()
);

-- Una persona puede tener varios roles (p. ej. Subdirección + Docente).
CREATE TABLE IF NOT EXISTS personal_roles (
  personal_id  integer NOT NULL REFERENCES personal(id) ON DELETE CASCADE,
  rol_id       integer NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  PRIMARY KEY (personal_id, rol_id)
);

-- ─── Plan de estudios ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS campos_formativos (
  id      serial PRIMARY KEY,
  clave   text NOT NULL UNIQUE,
  nombre  text NOT NULL,
  orden   smallint NOT NULL DEFAULT 0
);

-- Una fila por disciplina y grado (Historia de 1°, Historia de 2°…).
CREATE TABLE IF NOT EXISTS materias (
  id                  serial PRIMARY KEY,
  clave               text NOT NULL UNIQUE,      -- p. ej. FCE-2
  nombre              text NOT NULL,             -- Formación Cívica y Ética
  grado               smallint NOT NULL CHECK (grado BETWEEN 1 AND 3),
  campo_formativo_id  integer NOT NULL REFERENCES campos_formativos(id),
  orden               smallint NOT NULL DEFAULT 0
);

-- ─── Ciclo escolar ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ciclos_escolares (
  id      serial PRIMARY KEY,
  nombre  text NOT NULL UNIQUE,      -- 2026-2027
  anio_inicio smallint NOT NULL UNIQUE,
  activo  boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX IF NOT EXISTS ciclos_un_activo ON ciclos_escolares (activo) WHERE activo;

-- ─── Alumnos (matrícula permanente) ─────────────────────────────────
-- La matrícula es AAAA-NNNN: año en que el alumno ingresó a 1° + consecutivo.
-- No cambia al subir de grado ni al cambiar de grupo.
CREATE TABLE IF NOT EXISTS matricula_consecutivos (
  generacion  smallint PRIMARY KEY,
  ultimo      integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS alumnos (
  id                serial PRIMARY KEY,
  matricula         text NOT NULL UNIQUE,
  generacion        smallint NOT NULL,          -- año de ingreso a 1°
  apellido_paterno  text NOT NULL,
  apellido_materno  text NOT NULL DEFAULT '',
  nombres           text NOT NULL,
  estatus           text NOT NULL DEFAULT 'activo'
                    CHECK (estatus IN ('activo','baja','egresado')),
  creado_en         timestamptz NOT NULL DEFAULT now(),
  actualizado_en    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alumnos_nombre_idx ON alumnos (apellido_paterno, apellido_materno, nombres);

-- ─── Clases (grupos) ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS grupos (
  id        serial PRIMARY KEY,
  ciclo_id  integer NOT NULL REFERENCES ciclos_escolares(id) ON DELETE CASCADE,
  grado     smallint NOT NULL CHECK (grado BETWEEN 1 AND 3),
  letra     text NOT NULL CHECK (letra ~ '^[A-Z]$'),
  aula      text NOT NULL DEFAULT '',
  UNIQUE (ciclo_id, grado, letra)
);

-- Un alumno pertenece a un solo grupo por ciclo. Su historial son las
-- inscripciones de ciclos anteriores.
CREATE TABLE IF NOT EXISTS inscripciones (
  id         serial PRIMARY KEY,
  alumno_id  integer NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  grupo_id   integer NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
  ciclo_id   integer NOT NULL REFERENCES ciclos_escolares(id) ON DELETE CASCADE,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (alumno_id, ciclo_id)
);
CREATE INDEX IF NOT EXISTS inscripciones_grupo_idx ON inscripciones (grupo_id);

-- ─── Asignaciones docente + grupo + materia, y su horario ───────────
CREATE TABLE IF NOT EXISTS asignaciones (
  id           serial PRIMARY KEY,
  grupo_id     integer NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
  materia_id   integer NOT NULL REFERENCES materias(id),
  personal_id  integer REFERENCES personal(id) ON DELETE SET NULL,
  UNIQUE (grupo_id, materia_id)
);

CREATE TABLE IF NOT EXISTS horarios (
  id             serial PRIMARY KEY,
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  dia            smallint NOT NULL CHECK (dia BETWEEN 1 AND 5),  -- 1 = lunes
  inicio         time NOT NULL,
  fin            time NOT NULL CHECK (fin > inicio)
);

-- ─── Acceso al admin ────────────────────────────────────────────────
-- Una cuenta puede pertenecer a alguien del personal o ser la cuenta
-- inicial del sistema (personal_id nulo, es_admin = true).
CREATE TABLE IF NOT EXISTS usuarios (
  id             serial PRIMARY KEY,
  usuario        text NOT NULL UNIQUE,
  password_hash  text NOT NULL,
  personal_id    integer UNIQUE REFERENCES personal(id) ON DELETE CASCADE,
  es_admin       boolean NOT NULL DEFAULT false,
  activo         boolean NOT NULL DEFAULT true,
  sesion_version integer NOT NULL DEFAULT 1,   -- subirla invalida las sesiones abiertas
  ultimo_acceso  timestamptz,
  creado_en      timestamptz NOT NULL DEFAULT now()
);

-- ─── Datos de contacto y matrícula de personal ──────────────────────
-- Matrícula de personal: PER-AAAA-NNNN (año de alta + consecutivo).
-- Se distingue de la de alumnos (AAAA-NNNN) por el prefijo PER.
ALTER TABLE personal ADD COLUMN IF NOT EXISTS matricula text UNIQUE;
ALTER TABLE personal ADD COLUMN IF NOT EXISTS correo text;
ALTER TABLE personal ADD COLUMN IF NOT EXISTS telefono text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS personal_correo_idx ON personal (lower(correo));

CREATE TABLE IF NOT EXISTS personal_consecutivos (
  anio    smallint PRIMARY KEY,
  ultimo  integer NOT NULL DEFAULT 0
);

-- Personal dado de alta antes de existir la matrícula de personal.
DO $$
DECLARE p record; n integer;
BEGIN
  FOR p IN SELECT id, extract(year FROM creado_en)::int AS anio FROM personal WHERE matricula IS NULL ORDER BY id LOOP
    INSERT INTO personal_consecutivos (anio, ultimo) VALUES (p.anio, 1)
      ON CONFLICT (anio) DO UPDATE SET ultimo = personal_consecutivos.ultimo + 1
      RETURNING ultimo INTO n;
    UPDATE personal SET matricula = 'PER-' || p.anio || '-' || lpad(n::text, 4, '0') WHERE id = p.id;
  END LOOP;
END $$;

-- Acceso al admin otorgado a una persona aunque no sea Dirección/Subdirección.
ALTER TABLE personal ADD COLUMN IF NOT EXISTS acceso_admin boolean NOT NULL DEFAULT false;

-- ─── Perfil del alumno ──────────────────────────────────────────────
-- Ficha: datos estables que captura Trabajo Social. Uno por alumno; sigue
-- a la matrícula durante toda la secundaria.
CREATE TABLE IF NOT EXISTS alumno_fichas (
  alumno_id          integer PRIMARY KEY REFERENCES alumnos(id) ON DELETE CASCADE,
  -- Datos personales
  curp               text NOT NULL DEFAULT '',
  fecha_nacimiento   date,
  sexo               text NOT NULL DEFAULT '' CHECK (sexo IN ('', 'F', 'M', 'X')),
  domicilio          text NOT NULL DEFAULT '',
  colonia            text NOT NULL DEFAULT '',
  codigo_postal      text NOT NULL DEFAULT '',
  taller             text NOT NULL DEFAULT '',
  -- Salud
  tipo_sangre        text NOT NULL DEFAULT '',
  alergias           text NOT NULL DEFAULT '',
  enfermedades       text NOT NULL DEFAULT '',
  medicamentos       text NOT NULL DEFAULT '',
  discapacidad_bap   text NOT NULL DEFAULT '',   -- discapacidad / barreras para el aprendizaje
  servicio_medico    text NOT NULL DEFAULT '',   -- IMSS, ISSSTE, IMSS-Bienestar…
  nss                text NOT NULL DEFAULT '',
  alerta_docentes    text NOT NULL DEFAULT '',   -- lo que sí deben saber los docentes
  -- Entorno familiar
  vive_con           text NOT NULL DEFAULT '',
  situacion_familiar text NOT NULL DEFAULT '',
  num_hermanos       smallint,
  internet_en_casa   boolean,
  computadora        boolean,
  trabaja            boolean,
  beca               text NOT NULL DEFAULT '',
  -- Trabajo Social
  observaciones_ts   text NOT NULL DEFAULT '',
  actualizado_por    integer REFERENCES usuarios(id) ON DELETE SET NULL,
  actualizado_en     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alumno_tutores (
  id                   serial PRIMARY KEY,
  alumno_id            integer NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  nombre               text NOT NULL,
  parentesco           text NOT NULL DEFAULT '',
  telefono             text NOT NULL DEFAULT '',
  telefono_alt         text NOT NULL DEFAULT '',
  correo               text NOT NULL DEFAULT '',
  ocupacion            text NOT NULL DEFAULT '',
  vive_con_alumno      boolean NOT NULL DEFAULT true,
  autorizado_recoger   boolean NOT NULL DEFAULT true,
  contacto_emergencia  boolean NOT NULL DEFAULT false,
  orden                smallint NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS alumno_tutores_alumno_idx ON alumno_tutores (alumno_id);

-- Bitácora: todo lo que pasa con el alumno (registros de docentes desde la app
-- y seguimiento de Trabajo Social). Solo se agregan eventos; no se editan.
CREATE TABLE IF NOT EXISTS alumno_eventos (
  id             bigserial PRIMARY KEY,
  alumno_id      integer NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  tipo           text NOT NULL,      -- asistencia, reaccion, nota, tarea, sos, evaluacion,
                                     -- calificacion_periodo, seguimiento_ts
  datos          jsonb NOT NULL DEFAULT '{}',
  fecha          date NOT NULL,      -- día escolar (hora de CDMX)
  personal_id    integer REFERENCES personal(id) ON DELETE SET NULL,
  usuario_id     integer REFERENCES usuarios(id) ON DELETE SET NULL,
  asignacion_id  integer REFERENCES asignaciones(id) ON DELETE SET NULL,
  grupo_id       integer REFERENCES grupos(id) ON DELETE SET NULL,
  cliente_id     text UNIQUE,        -- id generado en el teléfono: evita duplicados al reenviar
  creado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alumno_eventos_alumno_idx ON alumno_eventos (alumno_id, creado_en DESC);

-- ─── Evaluación continua ────────────────────────────────────────────
-- Periodos de evaluación del ciclo (los define Dirección en el admin).
-- Si un ciclo no tiene periodos, la evaluación se calcula sobre todo el ciclo.
CREATE TABLE IF NOT EXISTS periodos (
  id        serial PRIMARY KEY,
  ciclo_id  integer NOT NULL REFERENCES ciclos_escolares(id) ON DELETE CASCADE,
  nombre    text NOT NULL,
  inicio    date NOT NULL,
  fin       date NOT NULL CHECK (fin >= inicio),
  orden     smallint NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS periodos_ciclo_idx ON periodos (ciclo_id, inicio);

-- Cada clase impartida: asignación (docente + grupo + materia) y fecha.
-- Se crea sola al registrar la primera asistencia o participación del día.
CREATE TABLE IF NOT EXISTS sesiones_clase (
  id             serial PRIMARY KEY,
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  fecha          date NOT NULL,
  personal_id    integer REFERENCES personal(id) ON DELETE SET NULL,
  tema           text NOT NULL DEFAULT '',
  creado_en      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asignacion_id, fecha)
);

-- Estado de cada alumno en una clase. Sin fila = presente y 0 participaciones.
CREATE TABLE IF NOT EXISTS sesion_alumnos (
  sesion_id        integer NOT NULL REFERENCES sesiones_clase(id) ON DELETE CASCADE,
  alumno_id        integer NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  asistencia       text NOT NULL DEFAULT 'present' CHECK (asistencia IN ('present','absent','late')),
  participaciones  smallint NOT NULL DEFAULT 0 CHECK (participaciones >= 0),
  PRIMARY KEY (sesion_id, alumno_id)
);

-- Tareas, trabajos en clase y exámenes que deja el docente.
CREATE TABLE IF NOT EXISTS actividades (
  id             serial PRIMARY KEY,
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  tipo           text NOT NULL CHECK (tipo IN ('tarea','trabajo','examen')),
  nombre         text NOT NULL,
  descripcion    text NOT NULL DEFAULT '',
  fecha          date NOT NULL,                 -- fecha de entrega / aplicación
  calificable    boolean NOT NULL DEFAULT true, -- false: solo entregó / no entregó
  creado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS actividades_asig_idx ON actividades (asignacion_id, fecha);

-- Resultado de cada alumno en una actividad. Sin fila = no entregó.
CREATE TABLE IF NOT EXISTS actividad_resultados (
  actividad_id   integer NOT NULL REFERENCES actividades(id) ON DELETE CASCADE,
  alumno_id      integer NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  entregado      boolean NOT NULL DEFAULT false,
  calificacion   numeric(4,2) CHECK (calificacion BETWEEN 0 AND 10),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actividad_id, alumno_id)
);

-- Porcentaje de cada rubro por clase (docente + grupo + materia).
CREATE TABLE IF NOT EXISTS ponderaciones (
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  rubro          text NOT NULL CHECK (rubro IN ('participacion','tarea','trabajo','examen')),
  porcentaje     smallint NOT NULL CHECK (porcentaje BETWEEN 0 AND 100),
  PRIMARY KEY (asignacion_id, rubro)
);

-- Criterios de evaluación libres: cada docente define, por clase, sus
-- conceptos y su porcentaje (deben sumar 100). La fuente dice de dónde sale
-- la calificación: de las actividades del criterio o de las participaciones.
CREATE TABLE IF NOT EXISTS criterios (
  id             serial PRIMARY KEY,
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  nombre         text NOT NULL,
  porcentaje     smallint NOT NULL CHECK (porcentaje BETWEEN 0 AND 100),
  fuente         text NOT NULL DEFAULT 'actividades' CHECK (fuente IN ('actividades','participacion')),
  orden          smallint NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS criterios_asig_idx ON criterios (asignacion_id, orden);

ALTER TABLE actividades ADD COLUMN IF NOT EXISTS criterio_id integer REFERENCES criterios(id) ON DELETE RESTRICT;
ALTER TABLE actividades ALTER COLUMN tipo DROP NOT NULL;

-- Clases que ya tenían actividades o porcentajes con los rubros fijos:
-- se convierten a criterios con los mismos nombres y porcentajes.
DO $$
DECLARE s record; pct jsonb;
BEGIN
  FOR s IN
    SELECT DISTINCT asignacion_id AS id FROM (
      SELECT asignacion_id FROM actividades WHERE criterio_id IS NULL
      UNION SELECT asignacion_id FROM ponderaciones) x
    WHERE NOT EXISTS (SELECT 1 FROM criterios c WHERE c.asignacion_id = x.asignacion_id)
  LOOP
    SELECT COALESCE(jsonb_object_agg(rubro, porcentaje), '{"participacion":10,"tarea":20,"trabajo":30,"examen":40}')
      INTO pct FROM ponderaciones WHERE asignacion_id = s.id;
    INSERT INTO criterios (asignacion_id, nombre, porcentaje, fuente, orden) VALUES
      (s.id, 'Participaciones', COALESCE((pct->>'participacion')::int, 0), 'participacion', 1),
      (s.id, 'Tareas', COALESCE((pct->>'tarea')::int, 0), 'actividades', 2),
      (s.id, 'Trabajos en clase', COALESCE((pct->>'trabajo')::int, 0), 'actividades', 3),
      (s.id, 'Exámenes', COALESCE((pct->>'examen')::int, 0), 'actividades', 4);
  END LOOP;
  UPDATE actividades a SET criterio_id = c.id FROM criterios c
   WHERE a.criterio_id IS NULL AND c.asignacion_id = a.asignacion_id
     AND c.nombre = CASE a.tipo WHEN 'tarea' THEN 'Tareas' WHEN 'trabajo' THEN 'Trabajos en clase' ELSE 'Exámenes' END;
END $$;

-- Ajustes manuales del docente sobre los promedios calculados (evidencias que
-- no están en la app). periodo_id 0 = todo el ciclo; criterio_id 0 = final.
CREATE TABLE IF NOT EXISTS ajustes_promedio (
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  periodo_id     integer NOT NULL DEFAULT 0,
  alumno_id      integer NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  criterio_id    integer NOT NULL DEFAULT 0,
  valor          numeric(4,1) NOT NULL CHECK (valor BETWEEN 0 AND 10),
  actualizado    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (asignacion_id, periodo_id, alumno_id, criterio_id)
);

-- Cierre del periodo: el docente firma y envía a Dirección. Se guarda la
-- copia oficial de los promedios; mientras exista, el periodo queda bloqueado.
CREATE TABLE IF NOT EXISTS cierres (
  asignacion_id  integer NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  periodo_id     integer NOT NULL REFERENCES periodos(id) ON DELETE CASCADE,
  cerrado_por    integer REFERENCES personal(id) ON DELETE SET NULL,
  cerrado_en     timestamptz NOT NULL DEFAULT now(),
  calificaciones jsonb NOT NULL,
  PRIMARY KEY (asignacion_id, periodo_id)
);

-- Fecha en que Dirección pide las calificaciones (antes del registro oficial
-- de la SEP, que es `fin`). NULL = el mismo día del registro oficial.
ALTER TABLE periodos ADD COLUMN IF NOT EXISTS entrega date;

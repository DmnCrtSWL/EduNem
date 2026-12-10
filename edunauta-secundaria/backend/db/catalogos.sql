-- Catálogos base. Idempotente.

INSERT INTO roles (clave, nombre, orden) VALUES
  ('direccion',       'Dirección',       1),
  ('subdireccion',    'Subdirección',    2),
  ('docente',         'Docente',         3),
  ('trabajo_social',  'Trabajo Social',  4),
  ('prefectura',      'Prefectura',      5),
  ('intendencia',     'Intendencia',     6)
ON CONFLICT (clave) DO UPDATE SET nombre = EXCLUDED.nombre, orden = EXCLUDED.orden;

-- Plan de Estudios 2022 de Educación Básica (Fase 6, secundaria).
INSERT INTO campos_formativos (clave, nombre, orden) VALUES
  ('lenguajes',  'Lenguajes',                          1),
  ('saberes',    'Saberes y Pensamiento Científico',   2),
  ('etica',      'Ética, Naturaleza y Sociedades',     3),
  ('humano',     'De lo Humano y lo Comunitario',      4)
ON CONFLICT (clave) DO UPDATE SET nombre = EXCLUDED.nombre, orden = EXCLUDED.orden;

-- Disciplinas por grado. clave = SIGLA-grado.
-- Solo se cargan la primera vez: después el catálogo se administra desde
-- el admin (Asignaturas) y no se sobrescriben ediciones ni borrados.
WITH d(sigla, nombre, campo, grados, orden) AS (VALUES
  ('ESP',  'Español',                             'lenguajes', ARRAY[1,2,3],  1),
  ('ING',  'Inglés',                              'lenguajes', ARRAY[1,2,3],  2),
  ('ART',  'Artes',                               'lenguajes', ARRAY[1,2,3],  3),
  ('MAT',  'Matemáticas',                         'saberes',   ARRAY[1,2,3],  4),
  ('BIO',  'Ciencias (Biología)',                 'saberes',   ARRAY[1],      5),
  ('FIS',  'Ciencias (Física)',                   'saberes',   ARRAY[2],      6),
  ('QUI',  'Ciencias (Química)',                  'saberes',   ARRAY[3],      7),
  ('GEO',  'Geografía',                           'etica',     ARRAY[1],      8),
  ('HIS',  'Historia',                            'etica',     ARRAY[1,2,3],  9),
  ('FCE',  'Formación Cívica y Ética',            'etica',     ARRAY[1,2,3], 10),
  ('TEC',  'Tecnología',                          'humano',    ARRAY[1,2,3], 11),
  ('TES',  'Tutoría y Educación Socioemocional',  'humano',    ARRAY[1,2,3], 12),
  ('EFI',  'Educación Física',                    'humano',    ARRAY[1,2,3], 13)
)
INSERT INTO materias (clave, nombre, grado, campo_formativo_id, orden)
SELECT d.sigla || '-' || g, d.nombre, g, cf.id, d.orden
FROM d
CROSS JOIN LATERAL unnest(d.grados) AS g
JOIN campos_formativos cf ON cf.clave = d.campo
WHERE NOT EXISTS (SELECT 1 FROM materias)
ON CONFLICT (clave) DO NOTHING;

-- Ciclo escolar vigente (septiembre–julio).
INSERT INTO ciclos_escolares (nombre, anio_inicio, activo)
SELECT '2026-2027', 2026, true
WHERE NOT EXISTS (SELECT 1 FROM ciclos_escolares);

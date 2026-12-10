# Entrevista con jefa de sector (preescolar y primaria) — 6 dic 2026

Conversación de ~1 h con una jefa de sector de preescolar y primaria (Morelia y Cinapécuaro, Michoacán). Se le presentó EduNem y ella mostró su propia "bitácora docente 26-27". Este documento resume lo útil para el producto.

## Perfil y disposición

- Tiene a su cargo 6 zonas escolares y 76 escuelas: 16 primarias en Morelia y la mayoría en Cinapécuaro. También supervisa colegios privados, que quedan fuera del piloto.
- Le gustó la herramienta y ofreció **abrir escuelas del sector para probarla**. Ve más disposición en Cinapécuaro que en Morelia.
- Ve probable la adopción "cuando le vean la utilidad".

## Cómo funciona la NEM según ella

- **Cadena de planeación:** programa sintético (nacional) → análisis del contexto de la escuela ("situación real") → se elige una problemática → **programa analítico** (lo elabora cada escuela) → plano didáctico: planeación y proyectos con metodologías sociocríticas.
- **El programa analítico es "el coco".** Desde el Plan 2022 casi ningún maestro lo construye. Descargan planeaciones de internet "para cumplir" y no parten de la realidad de su escuela.
- **Un proyecto toca aula, escuela y comunidad a la vez.** Ejemplo: escasez de agua. Español aporta la redacción de un documento; Formación Cívica, la organización de la comunidad para resolverlo; Matemáticas, otra parte.
- **Estructura del programa sintético:**
  - 4 campos formativos y 7 ejes articuladores, comunes a nivel nacional.
  - 6 fases: preescolar; 1.º–2.º, 3.º–4.º y 5.º–6.º de primaria; y secundaria.
  - Cada contenido se trabaja en 2 grados (en secundaria, en 3). Cada grado tiene sus propios PDA, de menor a mayor complejidad: identificar → ser consciente → analizar → practicar.
  - Ya no se habla de asignaturas sino de disciplinas.
- **En primaria** hay proyecto de aula, proyecto de escuela y proyecto comunitario.
- **Las boletas son por campo formativo**, no por materia. Ejemplos: Lenguajes agrupa español, inglés, artes y lengua de señas; Saberes y Pensamiento Científico agrupa matemáticas, física y química.
- **Lengua materna:** si la comunidad habla purépecha, la clase tiene que darse en purépecha.

## Su bitácora docente 26-27 (ofreció compartir el archivo)

Es, en la práctica, una lista de requisitos hecha en papel.

**Datos de la escuela**
- Datos del docente y calendario del ciclo, con eventos especiales y periódicos murales.
- Rol de guardias y comisiones (fecha, comisión, responsable).

**Alumnos y expediente**
- Estadística: inscripción por sexo y edad, altas y bajas con el periodo en que ocurrieron, y existencia.
- Inscripción: nombre, CURP, estado de salud, cumpleaños, tutor, ocupación, domicilio y teléfono.
- Documentos entregados: acta de nacimiento, CURP, boleta.
- Alumnos con barreras para el aprendizaje (intelectual, motriz, auditiva, visual; dificultades de lenguaje o de conducta; TDAH; TEA) y con aptitudes sobresalientes (intelectual, psicomotriz, artística, socioafectiva).

**Asistencia y evaluación**
- Control de asistencia mensual: asistencia, inasistencia, retardo y justificación.
- Criterios de evaluación **sugeridos** por campo formativo, porque muchos maestros "no saben qué evaluar". Ejemplos: participa, aporta ideas, colabora, entrega tareas, lectura, escritura.
- Para cada alumno: en qué campo formativo y con qué tipo de apoyo necesita ayuda.
- Concentrado por periodo: autoevaluación, coevaluación, participaciones, calificación por campo formativo y promedio.
- Concentrado final: diagnóstica → periodo 1 → periodo 2 → periodo 3 → promedio, por campo formativo.

**Reuniones**
- Juntas con padres: asistencia, tema, acuerdos y compromisos. Hay una por periodo, más extraordinarias.
- Consejo Técnico: 8 sesiones ordinarias más los talleres de formación continua. Se registra lugar, fecha, propósito, acciones, acuerdos y observaciones. **A los acuerdos nunca se les da seguimiento.**

**Incidencias y cierre de ciclo**
- Incidencias: lugar, fecha, qué pasó, participantes y procedimiento aplicado.
- Ficha descriptiva del grupo, para entregarla al maestro del siguiente grado: fortalezas, áreas de oportunidad, recomendaciones y alumnos más atrasados.

## Necesidades y peticiones para el producto

1. **Construir el programa analítico** a partir del contexto y la problemática de la escuela, y de ahí **sugerir proyectos**. En la reunión se dijo que la app ya usa el contexto socioeconómico de la escuela. Hoy ese contexto es un archivo fijo (`src/data/schoolContext.js`) y el "Plan IA" es un guion simulado, sin llamada a ningún modelo (ver abajo).
2. **Jerarquía de accesos.**
   - Preescolar y primaria: docente → director → supervisor → jefe de sector.
   - Secundaria: docente → director → supervisor → jefe de enseñanza.
   - Además: asesor técnico pedagógico (ATP) y trabajo social.
   - Cada nivel ve solo lo suyo, igual que en la plataforma de plantillas de la Secretaría.
3. **Detectar días sin clase:** comparar el pase de lista con el calendario oficial y avisar al supervisor o a la jefatura. Hoy suspenden clases varios días y el supervisor reporta "toda la semana".
4. **Ningún alumno sin calificación.** En noviembre, en una escuela, dos niños quedaron sin calificación en el SIGED.
5. **Reportes automáticos** que alimenten el plan de trabajo del supervisor y de la jefatura. Ellos lo arman a partir de las problemáticas de sus escuelas.
6. **Seguimiento de acuerdos** de Consejo Técnico y de juntas con padres.
7. **Expediente que pasa entre grados y niveles** (primaria → secundaria) y ficha descriptiva automática.
8. **Seguimiento de lectura de 1.er grado** por zona. Una zona ya lo lleva en Excel; conviene entrevistar a esa maestra.
9. **Avisos sensibles:** ante sospecha de abuso, el aviso va a las autoridades y a trabajo social, **no a los padres**. Estos avisos deben ser discretos y seguir el protocolo de la escuela.

## Adopción

- **Lo que más falta es tiempo.** Programas adicionales (vida saludable, becas, pesar a los niños, reuniones) saturan a los maestros. El indicador visible que proponen es **el tiempo que le queda libre al maestro**.
- **Calidad de la evaluación:** las calificaciones a veces se ponen "al tin marín". Solo los más comprometidos usan la evaluación para planear.
- **Barreras:**
  - El costo. Se le explicó que será gratis para escuelas públicas y que después se venderá a privadas.
  - Maestros mayores que no quieren usar tecnología. Se les puede ofrecer tomar foto a la lista en papel; además, muchos se están jubilando.
- **Referencia:** un programa de la Secretaría (en el audio suena a "Pacareid", antes "Pareid") ya enseña a crear proyectos y programa analítico con IA. La ventaja de EduNem es que todo va enlazado: lista → evaluación → planeación.
- **Plataformas actuales:** las que tienen algunas escuelas son arcaicas y solo sirven para pasar lista o subir evaluaciones.
- **Confidencialidad:** en otra ocasión un maestro copió la idea, así que en las entrevistas hay que contar solo lo necesario.

## Siguientes pasos acordados

- **Diciembre:** terminar las partes bloqueadas de la app. En vacaciones ya no reciben visitas.
- **Enero:** semana de entrevistas en Cinapécuaro, coordinada con Francisco.
  - 2 personas por perfil, de 15 a 20 minutos cada una.
  - Perfiles: jefe de sector, supervisor, ATP, director, docente y trabajo social. En secundaria, jefe de enseñanza.
  - En cada perfil, idealmente una persona que maneje tecnología y otra que no.
- **Pendiente:** recibir el archivo de la bitácora docente 26-27.

## Lo que falta en el código hoy

- **Roles:** `backend/db/catalogos.sql` solo tiene roles dentro de una escuela (dirección, subdirección, docente, trabajo social, prefectura, intendencia). Faltan supervisor, jefe de sector, ATP y jefe de enseñanza, y las entidades zona y sector.
- **Nivel:** `backend/db/schema.sql` está pensado para secundaria, con calificaciones por materia. Primaria necesita boleta por campo formativo.
- **No existe todavía:**
  - Programa analítico y PDA. Los 7 ejes articuladores solo existen como texto fijo en `src/data/schoolContext.js`, no en la base de datos.
  - Generación real con IA. `AILessonPlanner.jsx` simula las respuestas con `setTimeout`, y las planeaciones se guardan en un almacén genérico (`/api/data/:id`), no en tablas.
  - Evaluación diagnóstica como periodo.
  - Autoevaluación y coevaluación.
  - Incidencias con protocolo.
  - Consejo Técnico y juntas con padres, con seguimiento de acuerdos.
  - Rol de guardias y comisiones.
  - Ficha descriptiva del grupo.
  - Alerta de días sin pase de lista.
- **Ya cubierto:** campos formativos, periodos con calendario, expediente del alumno con trabajo social y cierre y firma de calificaciones.

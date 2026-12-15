/**
 * Contextos de la Nueva Escuela Mexicana (NEM) y Diagnóstico Escolar Institucional
 * Integra el documento oficial de la SEP ("La NEM y su impacto en la sociedad")
 * y el contexto hyper-robusto de la escuela (Contexto 2).
 */

export const NEM_OFFICIAL_PILARS = {
  documentTitle: 'La Nueva Escuela Mexicana y su impacto en la sociedad',
  author: 'Dra. Martha Velda Hernández Moreno (Secretaría de Educación Pública)',
  approach: 'Proyecto educativo con enfoque crítico, humanista y comunitario para formar estudiantes con una visión integral, equidad y excelencia.',
  articuladores: [
    { id: 'inclusion', name: 'Inclusión', desc: 'Garantizar el acceso universal y la atención a la diversidad.' },
    { id: 'pensamiento_critico', name: 'Pensamiento Crítico', desc: 'Desarrollar la capacidad de razonar, cuestionar y proponer soluciones.' },
    { id: 'interculturalidad', name: 'Interculturalidad Crítica', desc: 'Valorar la diversidad étnica, cultural y social.' },
    { id: 'igualdad_genero', name: 'Igualdad de Género', desc: 'Fomentar la equidad sustantiva y el respeto mutuo.' },
    { id: 'vida_saludable', name: 'Vida Saludable', desc: 'Promover hábitos alimentarios sanos, actividad física y salud emocional.' },
    { id: 'lectura_escritura', name: 'Apropiación de las Culturas a través de la Lectura y Escritura', desc: 'Fortalecer la comprensión lectora y expresión escrita.' },
    { id: 'artes_estetica', name: 'Artes y Experiencias Estéticas', desc: 'Estimular la creatividad y apreciación artística.' }
  ],
  camposFormativos: [
    { id: 'lenguajes', name: 'I. Lenguajes' },
    { id: 'saberes_pensamiento', name: 'II. Saberes y Pensamiento Científico' },
    { id: 'etica_naturaleza', name: 'III. Ética, Naturaleza y Sociedades' },
    { id: 'humano_comunitario', name: 'IV. De lo Humano y lo Comunitario' }
  ],
  metodologias: [
    { id: 'abpc', name: 'Aprendizaje Basado en Proyectos Comunitarios (ABPC)' },
    { id: 'steam', name: 'Aprendizaje Basado en Indagación (STEAM)' },
    { id: 'abp', name: 'Aprendizaje Basado en Problemas (ABP)' },
    { id: 'as', name: 'Aprendizaje Servicio (AS)' }
  ],
  evaluacionFormativa: 'Evaluación autorregulada y continua, centrada en el proceso de aprendizaje sin enfoque punitivo.'
};

// Contexto real de la escuela. Fuentes: listas de asistencia y horario oficiales
// del ciclo 2026-2027, directorio SEP (escuelasmex.com, datos 2022-23), INEGI 2010
// (localidad Villa Magna) y prensa local (nov. 2026). Lo marcado como
// "Por confirmar" aún no tiene fuente: no se debe inventar.
export const SCHOOL_CONTEXT_ROBUST = {
  institution: {
    name: 'Escuela Secundaria Técnica No. 150',
    shortName: 'EST 150',
    cct: '16DST0150Q',
    zone: 'Zona Escolar 01',
    shift: 'Matutino (07:30 - 14:30 hrs, receso 10:50 - 11:10)',
    address: 'Calle Cacatuas s/n, Conj. Hab. La Hacienda (zona Villa Magna), Morelia, Michoacán, C.P. 58330',
    founded: 2014,
    enrollmentTotal: 477,           // listas 2026-2027: 1° 174, 2° 151, 3° 152
    groups: 12,                     // A–D en cada grado
    averageClassSize: 40,
    workshops: ['Contabilidad', 'Diseño', 'Confección del vestido', 'Informática'],
    status: 'Escuela prioritaria; alumnado con Beca Benito Juárez',
  },
  communityProfile: {
    socioeconomicLevel: 'Periferia poniente de Morelia: fraccionamientos de vivienda de interés social con servicios básicos casi completos (INEGI 2010).',
    familyStructure: 'Por confirmar con el diagnóstico de Trabajo Social (tutores, estructura familiar, escolaridad de padres).',
    mainActivities: 'Por confirmar. Zona habitacional alejada ~15 km del centro: traslados largos en transporte público (la escuela está junto a la base de microbuses).',
    communityRiskFactors: [
      'Zona considerada prioritaria para prevención del delito juvenil: en nov. 2026 se anunció un centro comunitario federal en Villa Magna/La Hacienda (programa México Imparable).',
      'Baja conectividad en casa: solo ~13% de las viviendas de Villa Magna tenía internet en 2010.',
      'Alta concentración de escuelas y población en edad escolar en pocas cuadras.',
    ],
  },
  infrastructureAndResources: {
    connectivity: 'Por confirmar en el plantel. En casa, la mayoría de las familias no tiene internet: planear actividades que no dependan de conexión.',
    mobilePolicy: 'Por confirmar (acuerdos del CTE).',
    availableEquipment: 'Registro SEP 2022-23: 9 aulas y 22 computadoras. Por confirmar estado actual.',
    primarySupports: 'Libros de Texto Gratuitos (Fase 6), libreta y materiales de bajo costo. Talleres de tecnología: Contabilidad, Diseño, Confección del vestido e Informática.',
  },
  pemcPriorities: {
    priority1_literacy: 'Por definir con el diagnóstico del CTE (no hay resultados públicos de PLANEA/MEJOREDU para esta escuela).',
    priority2_coexistence: 'Cultura de paz y prevención de violencia, en línea con la prioridad de la zona.',
    priority3_attendance: 'Seguimiento de asistencia y puntualidad (traslados largos desde fraccionamientos).',
    priority4_communityProjects: 'Vinculación con la comunidad de Villa Magna / La Hacienda y el nuevo centro comunitario.',
  },
};

/**
 * Función Ensambladora del Motor de Planeaciones (4 Contextos)
 */
export function build4ContextNEMPrompt(group, currentMonthData) {
  const attendanceRate = group && group.students && group.students.length > 0
    ? Math.round((group.students.filter(s => s.attendance === 'present').length / group.students.length) * 100)
    : 95;

  const exceptionCount = group && group.students
    ? group.students.filter(s => s.status === 'exception' || s.sosReported).length
    : 0;

  return {
    context1_nem: {
      title: 'Contexto 1: La Nueva Escuela Mexicana (SEP)',
      ejes: NEM_OFFICIAL_PILARS.articuladores.map(a => a.name).join(', '),
      metodologia: 'Aprendizaje Basado en Proyectos Comunitarios (ABPC) y Evaluación Formativa'
    },
    context2_escuela: {
      title: `Contexto 2: Diagnóstico de la ${SCHOOL_CONTEXT_ROBUST.institution.shortName} (Morelia)`,
      cct: SCHOOL_CONTEXT_ROBUST.institution.cct,
      restriccion: SCHOOL_CONTEXT_ROBUST.infrastructureAndResources.connectivity,
      soportePrimario: SCHOOL_CONTEXT_ROBUST.infrastructureAndResources.primarySupports,
      prioridadPEMC: SCHOOL_CONTEXT_ROBUST.pemcPriorities.priority1_literacy
    },
    context3_grupo: {
      title: `Contexto 3: Perfil 360° del Grupo ${group ? group.name : '3°A'}`,
      totalAlumnos: group ? group.students.length : 40,
      asistenciaReal: `${attendanceRate}% presente hoy`,
      alumnosConAtencion: `${exceptionCount} alumno(s) con aviso o seguimiento socioemocional/asistencia`
    },
    context4_docente: {
      title: 'Contexto 4: Enfoque y Autonomía del Docente',
      lema: currentMonthData?.teacherMotto || 'Formar ciudadanos críticos con amor a su comunidad',
      objetivo: currentMonthData?.monthObjective || 'Dominar aprendizajes del programa mediante proyectos comunitarios aplicados.',
      enfoque: currentMonthData?.classFocus || 'Debate oral en equipos, trabajo en libreta física sin internet'
    }
  };
}

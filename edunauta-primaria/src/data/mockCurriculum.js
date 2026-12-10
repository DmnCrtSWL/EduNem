export const mockCurriculum = {
  schoolContext: {
    name: 'Escuela Secundaria Técnica No. 150 (Morelia)',
    state: 'Michoacán',
    modality: 'Técnica - Turno Matutino',
    socioeconomicProfile: 'Periferia poniente de Morelia (Villa Magna / La Hacienda): vivienda de interés social, escuela prioritaria, baja conectividad en casa.',
    technologicalResources: {
      classrooms: 'Por confirmar en el plantel.',
      computerLab: 'Registro SEP 2022-23: 22 computadoras; taller de Informática en 3°.',
      studentDevices: 'Por confirmar con el diagnóstico de Trabajo Social.'
    },
    educationalPriorities: [
      'Prioridades académicas por definir con el diagnóstico del CTE.',
      'Fomento de la lectura resolutiva y comprensión de textos en todas las asignaturas.',
      'Prevención de violencia y seguimiento con Trabajo Social (zona prioritaria de prevención juvenil).'
    ]
  },
  camposFormativos: [
    {
      id: 'saberes',
      name: 'Saberes y Pensamiento Científico',
      subjects: ['Matemáticas I, II, III', 'Biología', 'Física', 'Química'],
      currentEje: 'Pensamiento Crítico y Vida Saludable'
    },
    {
      id: 'lenguajes',
      name: 'Lenguajes',
      subjects: ['Español I, II, III', 'Inglés I, II, III', 'Artes'],
      currentEje: 'Apropiación de las culturas a través de la lectura y la escritura'
    },
    {
      id: 'etica',
      name: 'Ética, Naturaleza y Sociedades',
      subjects: ['Formación Cívica y Ética', 'Historia', 'Geografía'],
      currentEje: 'Inclusión e Interculturalidad crítica'
    },
    {
      id: 'humano',
      name: 'De lo Humano y lo Comunitario',
      subjects: ['Educación Física', 'Tecnología', 'Tutoría y Educación Socioemocional'],
      currentEje: 'Igualdad de género y Vida Saludable'
    }
  ],
  autonomiaCurricular: [
    { id: 'taller-agri', name: 'Taller de Agropecuaria y Huertos Escolares', grade: 'Todos' },
    { id: 'taller-robo', name: 'Introducción a la Robótica con Material Reciclado', grade: '2° y 3°' },
    { id: 'club-lectura', name: 'Club de Lectura y Creación Literaria', grade: 'Todos' },
    { id: 'regu-mates', name: 'Taller de Regularización Lógico-Matemática', grade: '1° y 2°' }
  ]
};

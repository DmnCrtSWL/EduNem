const firstNamesM = ['Mateo', 'Santiago', 'Sebastián', 'Leonardo', 'Matías', 'Emiliano', 'Diego', 'Daniel', 'Miguel', 'Alexander', 'Gael', 'David', 'Fernando', 'Carlos', 'Eduardo', 'Ricardo', 'Javier', 'Hugo', 'Rodrigo', 'Andrés'];
const firstNamesF = ['Sofía', 'Valentina', 'Regina', 'Maria José', 'Ximena', 'Camila', 'Valeria', 'Luciana', 'Victoria', 'Renata', 'Natalia', 'Isabella', 'Daniela', 'Fernanda', 'Andrea', 'Alejandra', 'Mariana', 'Gabriela', 'Paulina', 'Jimena'];
const lastNames = ['García', 'Martínez', 'López', 'González', 'Pérez', 'Rodriguez', 'Sánchez', 'Ramirez', 'Cruz', 'Flores', 'Gómez', 'Morales', 'Vázquez', 'Reyes', 'Jiménez', 'Torres', 'Diaz', 'Gutiérrez', 'Mendoza', 'Ruiz', 'Aguilar', 'Ortiz', 'Chávez', 'Romero', 'Herrera'];

const socialNotes = [
  'Ninguna observación particular. Estructura familiar estable.',
  '⚠️ Sin acceso a internet ni computadora en casa. Entregar tareas impresas o en pizarrón.',
  '🏥 Alergia severa al polvo y polen. Mantener ventilación.',
  '💬 Tutor responsable: Abuela materna (Sra. Carmen). Jornada laboral de padres extendida.',
  '⭐ Alumno sobresaliente en matemáticas. Canalizar a olimpiada escolar.',
  '⚠️ Dificultad visual leve. Ubicar en las primeras 2 filas del aula.',
  '🤝 Requiere apoyo en comprensión lectora. Trabajo social en seguimiento semanal.',
  '⚠️ Situación económica vulnerable. Exento de cuotas para materiales pedagógicos por Dirección.',
  '🏥 Astigmatismo. Usa lentes graduados en clase.'
];

const raw2A = [
  "AGUILAR CASTAÑEDA DILAN JOSUE", "ALQUICIRA FONSECA CHELSEA", "AVALOS JACOBO GUILLERMO",
  "AYALA AYALA CAMERON DOMINIC", "AYALA AYALA KENIA KAMIL", "BARRIGA CALVILLO YASMIN",
  "BARRIGA FABIAN ERICK SAID", "BRUNO BAEZ SANTIAGO", "CARRANZA MOYA HELLEN",
  "CARRASCO GUEVARA IAN DAVID", "CISNEROS CISNEROS JOSE ANGELLO", "COVARRUBIAS VILLANUEVA ROBERTO",
  "CRUZ GOMEZ FATIMA GUADALUPE", "EQUIHUA MOLINA DIEGO ZAIR", "GARCIA ZAVALA AXEL ARON",
  "GONZALEZ HERREJON SHERLIN YARELY", "GONZALEZ NAVA LAYLA ENID", "GUERRERO OJEDA XIMENA",
  "GUILLEN OLIVO JAPHET", "GUTIERREZ SOLORZANO SANTIAGO", "GUZMAN PEREZ DIEGO URIEL",
  "MACEDO DELGADO EDISON YANDEL", "MANCILLA SANCHEZ MAILEN", "MEDEROS SANTIBAÑEZ ALBERTO",
  "MEDINA DIAZ FATIMA TONANTZIN", "MENESES RUIZ DULCE LUNA", "MURILLO ORTIZ DULCE THAILIN",
  "OLIVO MENDEZ KENNETH AMAURY", "PAYAN VALLADARES NATALIA", "PEREZ ALVA EDGAR ANDRES",
  "PINEDA GONZALEZ JORGE DANIEL", "ROJAS MONROY DYLAN SAMIR", "ROSAS MARTINEZ VALERIA",
  "RUIZ CISNEROS JEIMY", "SANCHEZ TORRES ARIADNE NOEMI", "SANTILLAN AGUILAR ALISSON NAHOMI",
  "TELLEZ GUERRERO KENNETH SANTIAGO"
];

const raw2B = [
  "ALCALÁ LOPEZ PEYTON", "ALCARAZ SOTELO MELISA", "ALVAREZ BARAJAS AXEL JULIAN",
  "ANDRADE CHAVEZ MARIA DAYANA", "ANDRADE ZAVALA CAMILA GISELLE", "ASCENCIO SANCHEZ SANTIAGO TADEO",
  "CARLOS DIMAS ADRIAN ISMAEL", "CHAVEZ PEREZ NATALIA AIRAM", "CHAVEZ SOSA NASHLY DANIELA",
  "CORTES VELASCO FRANCISCO BALAM", "CORZA AYALA BRIANA YOLETH", "DIAZ BARRIGA LOPEZ CAMILA YAMILETH",
  "ESPINOSA RENTERIA TANIA", "ESQUIVEL LOPEZ MAXIMILIANO", "FLORES CAMARENA ROBERTO",
  "FRAGA RODRIGUEZ GERALDI GUADALUPE", "GALINDO ALVARADO KEYLA", "GARCIA MORA PAOLA",
  "GOMEZ GARCIA ABRIL VALERIA", "GUZMAN SANTOS KARLA YAMILETH", "LOPEZ ALCANTAR PAOLA SHIREL",
  "MALAGA GUERRERO CARLOS ELÍAS", "OJEDA CORTES MAYTE ANJELIN", "OLIVO MENDEZ MELANY SOFIA",
  "OLIVEROS TINOCO JENIFER SIRANI", "PALOMARES RAMIREZ KENIA ARLETH", "PEÑALOZA REYES YULEIDY",
  "RANGEL SANDOVAL ANDREA ISABEL", "RAMIREZ BARRERA VERANIA", "REYES BARRAGAN ALEJANDRO KAMIL",
  "RODRIGUEZ RODRIGUEZ STEPHANIE PAULET", "SANCHEZ VENEGAS NATHALIA VALENTINA", "SANTOYO LOPEZ KEVIN AXEL",
  "SORIA VILLA MEIBY DANAE", "VAZQUEZ TINOCO LUIS GONZALO", "VILLALBA FIGUEROA DEREK SANTIAGO",
  "CARRILLO ESPINOZA DELANCEY KOOX", "VAZQUEZ ESPINOZA VANESSA GUADALUPE"
];

const raw2D = [
  "ALFARO REYES VICTORIA MICHELL", "ALVAREZ ABURTO STEPHANIA GUADALUPE", "BARRIENTOS VARGAS NIGEL SANTIAGO",
  "CARMONA ALCANTAR YESENIA MONSERRATH", "CHAVEZ ESTRADA BRIAN EDUARDO", "CHAVEZ HERNANDEZ FERNANDO ALEXANDER",
  "CORIA MURILLO KATHERINE GUADALUPE", "CORREA TORRES DEREK URIEL", "CORTES BARRIGA LINA SANTOS",
  "CORTES GONZALEZ RICARDO ALEJANDRO", "CRUZ PAREDES JESUS ANTOLIN", "DUEÑAS LOPEZ EVELYN RENATA",
  "DURAN MEDINA LUCK TADEO", "ESQUIVEL CABALLERO LEILANI", "FLORES CORREA EITAN MATEO",
  "FUENTES RAZO ISABELA", "GARCIA RODRIGUEZ CAMILA", "GONZALEZ CACARI JAIRO ALEXANDER",
  "GONZALEZ RAZO OLIVER YAEL", "HERNANDEZ GUZMAN ANTHONY JACOB", "HERNANDEZ HERNANDEZ SOFIA",
  "HERNANDEZ TAFOYA ALEJANDRA", "JACOBO OROPEZA AXEL ALBERTO", "JACOBO SARABIA ALEXIS SAID",
  "MARTINEZ PEREZ BRAULIO EMILIO", "MELCHOR CORONA EDWIN RICARDO", "MEZA JAIMES MANUEL",
  "MOLINA CORTES PARIS", "MUJICA ALVARADO DIEGO EMMANUEL", "NAVA VENEGAS RENATA",
  "ORTIZ MONTES ANDREA VANESSA", "PEREZ PEÑALOZA DILAN DANIEL", "PEREZ RUIZ DANIELA ARISBET",
  "RANGEL OROZCO ANGEL TADEO", "RIVERA VAZQUEZ JOCELYN ALEXANDRA", "SIXTOS VILLA BRAYAN ALONSO",
  "TORRES SANTANA KIMBERLY NIRVANA", "TOVAR GUZMAN IAN JOSUE", "VILLA HERRERA YOSEF AHORY"
];

const titleCase = (str) => str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

function generateStudents(count, groupId, startId = 1) {
  const rawStudents = [];
  
  let sourceArray = null;
  if (groupId === '2a') sourceArray = raw2A;
  if (groupId === '2b') sourceArray = raw2B;
  if (groupId === '2d') sourceArray = raw2D;
  
  const gIdx = Math.max(0, ['1a', '1b', '2a', '2b', '3a', '3b'].indexOf(groupId));
  
  // Si tenemos lista real, usamos esos, de lo contrario usamos count aleatorio
  const loopCount = sourceArray ? sourceArray.length : count;
  
  if (sourceArray) {
    sourceArray.sort((a, b) => a.localeCompare(b));
  }

  for (let i = 0; i < loopCount; i++) {
    const isMale = i % 2 === 0;
    
    let fullName = '';
    if (sourceArray) {
       const parts = sourceArray[i].split(' ');
       if (parts.length >= 3) {
         fullName = `${titleCase(parts.slice(0, 2).join(' '))}, ${titleCase(parts.slice(2).join(' '))}`;
       } else {
         fullName = `${titleCase(parts[0])}, ${titleCase(parts[1])}`;
       }
    } else {
      const firstName = isMale ? firstNamesM[(i + gIdx * 5) % firstNamesM.length] : firstNamesF[(i + gIdx * 7) % firstNamesF.length];
      const lastName1 = lastNames[(i * 3 + gIdx * 4) % lastNames.length];
      const lastName2 = lastNames[(i * 7 + gIdx * 3 + 1) % lastNames.length];
      fullName = `${lastName1} ${lastName2}, ${firstName}`;
    }
    
    const hasNote = i % 3 === 0 || i === 2 || i === 7;
    const note = hasNote ? socialNotes[i % socialNotes.length] : socialNotes[0];

    rawStudents.push({
      name: fullName,
      gender: isMale ? 'M' : 'F',
      avatar: isMale ? '👨‍🎓' : '👩‍🎓',
      socialNote: note,
      attendance: 'present',
      mood: 'normal', 
      performance: 'normal', 
      teacherNote: '',
      sosReported: false,
      status: 'ok',
      parentVisibility: {
        grades: true,
        behavior: true,
        achievements: true,
        socialNotes: false,
        aiAlerts: false
      },
      historicalAverages: {
        attendance: Math.floor(88 + (i % 12)),
        grade: (7.2 + (i % 28) * 0.1).toFixed(1)
      },
      comments: (i % 2 === 0) ? [
        { author: 'Prof. Ruiz (Matemáticas)', date: 'Hace 2 días', text: 'Excelente participación en la resolución de ecuaciones cuadráticas. Muestra mucho interés.' },
        { author: 'Profa. Elena (Historia)', date: 'La semana pasada', text: 'Le cuesta concentrarse al final de la clase, pero siempre cumple con sus tareas.' }
      ] : (i % 3 === 0) ? [
        { author: 'Prof. Gómez (Física)', date: 'Ayer', text: 'Llegó sin material para la práctica de laboratorio por segunda vez consecutiva.' }
      ] : []
    });
  }

  // Ordenar estrictamente por orden alfabético A-Z según Apellido Paterno
  rawStudents.sort((a, b) => a.name.localeCompare(b.name, 'es'));

  // Asignar número de lista oficial (1, 2, 3...) tras el ordenamiento alfabético
  return rawStudents.map((s, idx) => {
    let initialMood = s.mood;
    let initialPerformance = s.performance;
    let initialStatus = s.status;
    let initialAttendance = s.attendance;
    let initialTeacherNote = s.teacherNote;

    // Asignar excepciones de demostración en alumnos clave del grupo 2B
    if (groupId === '2b' && idx === 3) { // 4to alumno en lista alfabética
      initialMood = 'sad';
      initialPerformance = 'doubts';
      initialStatus = 'exception';
      initialTeacherNote = 'Se nota distraído hoy. Comentó que no pudo dormir bien por un asunto familiar.';
    } else if (groupId === '2b' && idx === 5) { // 6to alumno en lista alfabética
      initialMood = 'energetic';
      initialPerformance = 'excellent';
      initialStatus = 'ok';
      initialTeacherNote = 'Excelente resolución del problema de fracciones en el pizarrón. Ayudó a sus compañeros de banca.';
    } else if (groupId === '2b' && idx === 8) { // 9no alumno en lista alfabética
      initialAttendance = 'absent';
      initialStatus = 'exception';
    }

    return {
      ...s,
      id: `${groupId}-s-${startId + idx}`,
      listNumber: idx + 1,
      attendance: initialAttendance,
      mood: initialMood,
      performance: initialPerformance,
      teacherNote: initialTeacherNote,
      status: initialStatus
    };
  });
}

// Generación de alumnos compartidos por salón físico (30 por salón)
const students1A = generateStudents(30, '1a', 101);
const students1B = generateStudents(30, '1b', 201);
const students2A = generateStudents(30, '2a', 301);
const students2B = generateStudents(30, '2b', 401);
const students3A = generateStudents(30, '3a', 501);
const students3B = generateStudents(30, '3b', 601);
const students2D = generateStudents(30, '2d', 701);

// Official school schedules in CDMX time (America/Mexico_City)
export const mockGroups = [
  // --- FRANCISCO MP: LENGUAJES (ESPAÑOL) ---
  {
    id: '1a-esp',
    grade: '1°',
    group: 'A',
    name: '1°A - Español I',
    subject: 'Español I',
    campoFormativo: 'Lenguajes',
    classroom: 'Aula 01 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '08:40 - 10:20 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 8, startMin: 40, endHour: 10, endMin: 20 },
    totalStudents: 30,
    students: students1A
  },
  {
    id: '1b-esp',
    grade: '1°',
    group: 'B',
    name: '1°B - Español I',
    subject: 'Español I',
    campoFormativo: 'Lenguajes',
    classroom: 'Aula 02 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '08:40 - 10:20 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 8, startMin: 40, endHour: 10, endMin: 20 },
    totalStudents: 30,
    students: students1B
  },
  {
    id: '2a-esp',
    grade: '2°',
    group: 'A',
    name: '2°A - Español II',
    subject: 'Español II',
    campoFormativo: 'Lenguajes',
    classroom: 'Aula 03 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '07:00 - 08:40 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 7, startMin: 0, endHour: 8, endMin: 40 },
    totalStudents: 30,
    students: students2A
  },
  {
    id: '2b-esp',
    grade: '2°',
    group: 'B',
    name: '2°B - Español II',
    subject: 'Español II',
    campoFormativo: 'Lenguajes',
    classroom: 'Aula 04 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '10:40 - 12:10 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 10, startMin: 40, endHour: 12, endMin: 10 },
    totalStudents: 30,
    students: students2B
  },
  {
    id: '3a-esp',
    grade: '3°',
    group: 'A',
    name: '3°A - Español III',
    subject: 'Español III',
    campoFormativo: 'Lenguajes',
    classroom: 'Aula 05 - Edificio B',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '07:00 - 08:40 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 7, startMin: 0, endHour: 8, endMin: 40 },
    totalStudents: 30,
    students: students3A
  },
  {
    id: '3b-esp',
    grade: '3°',
    group: 'B',
    name: '3°B - Español III',
    subject: 'Español III',
    campoFormativo: 'Lenguajes',
    classroom: 'Aula 06 - Edificio B',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '12:10 - 13:40 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 12, startMin: 10, endHour: 13, endMin: 40 },
    totalStudents: 30,
    students: students3B
  },

  // --- FRANCISCO MP: ÉTICA, NATURALEZA Y SOCIEDADES (HISTORIA) ---
  {
    id: '1a-his',
    grade: '1°',
    group: 'A',
    name: '1°A - Historia I',
    subject: 'Historia I',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 01 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '10:40 - 12:10 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 10, startMin: 40, endHour: 12, endMin: 10 },
    totalStudents: 30,
    students: students1A
  },
  {
    id: '1b-his',
    grade: '1°',
    group: 'B',
    name: '1°B - Historia I',
    subject: 'Historia I',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 02 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '12:10 - 13:40 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 12, startMin: 10, endHour: 13, endMin: 40 },
    totalStudents: 30,
    students: students1B
  },
  {
    id: '2a-his',
    grade: '2°',
    group: 'A',
    name: '2°A - Historia II',
    subject: 'Historia II',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 03 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '12:10 - 13:40 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 12, startMin: 10, endHour: 13, endMin: 40 },
    totalStudents: 30,
    students: students2A
  },
  {
    id: '2b-his',
    grade: '2°',
    group: 'B',
    name: '2°B - Historia II',
    subject: 'Historia II',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 04 - Edificio A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '07:00 - 08:40 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 7, startMin: 0, endHour: 8, endMin: 40 },
    totalStudents: 30,
    students: students2B
  },
  {
    id: '3a-his',
    grade: '3°',
    group: 'A',
    name: '3°A - Historia III',
    subject: 'Historia III',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 05 - Edificio B',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '08:40 - 10:20 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 8, startMin: 40, endHour: 10, endMin: 20 },
    totalStudents: 30,
    students: students3A
  },
  {
    id: '3b-his',
    grade: '3°',
    group: 'B',
    name: '3°B - Historia III',
    subject: 'Historia III',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 06 - Edificio B',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: '10:40 - 12:10 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 10, startMin: 40, endHour: 12, endMin: 10 },
    totalStudents: 30,
    students: students3B
  },

  // --- PROFE RICARDO: TECNOLOGÍA ---
  {
    id: '2d-fce',
    grade: '2°',
    group: 'D',
    name: '2°D - Formación Cívica y Ética',
    subject: 'Formación Cívica y Ética',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 2D',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: 'Jue 09:10 - 10:00 / Vie 11:10 - 12:00',
    scheduleRules: [
      { days: [4], startHour: 9, startMin: 10, endHour: 10, endMin: 0 },
      { days: [5], startHour: 11, startMin: 10, endHour: 12, endMin: 0 }
    ],
    totalStudents: students2D.length,
    students: students2D
  },

  {
    id: '1a-mat',
    grade: '1°',
    group: 'A',
    name: '1°A - Matemáticas I',
    subject: 'Matemáticas I',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 01 - Edificio A',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '07:00 - 08:40 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 7, startMin: 0, endHour: 8, endMin: 40 },
    totalStudents: 30,
    students: students1A
  },
  {
    id: '1b-mat',
    grade: '1°',
    group: 'B',
    name: '1°B - Matemáticas I',
    subject: 'Matemáticas I',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 02 - Edificio A',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '07:00 - 08:40 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 7, startMin: 0, endHour: 8, endMin: 40 },
    totalStudents: 30,
    students: students1B
  },
  {
    id: '2a-fce',
    grade: '2°',
    group: 'A',
    name: '2°A - Formación Cívica y Ética',
    subject: 'Formación Cívica y Ética',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 2A',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: 'Lun 13:40 - 14:30 / Jue 12:50 - 13:40',
    scheduleRules: [
      { days: [1], startHour: 13, startMin: 40, endHour: 14, endMin: 30 },
      { days: [4], startHour: 12, startMin: 50, endHour: 13, endMin: 40 }
    ],
    totalStudents: students2A.length,
    students: students2A
  },
  {
    id: '2b-fce',
    grade: '2°',
    group: 'B',
    name: '2°B - Formación Cívica y Ética',
    subject: 'Formación Cívica y Ética',
    campoFormativo: 'Ética, Naturaleza y Sociedades',
    classroom: 'Aula 2B',
    teacherId: 'usr_5',
    teacherName: 'Francisco MP',
    schedule: 'Lun 12:50 - 13:40 / Mié 07:30 - 08:20',
    scheduleRules: [
      { days: [1], startHour: 12, startMin: 50, endHour: 13, endMin: 40 },
      { days: [3], startHour: 7, startMin: 30, endHour: 8, endMin: 20 }
    ],
    totalStudents: students2B.length,
    students: students2B
  },
  {
    id: '3a-mat',
    grade: '3°',
    group: 'A',
    name: '3°A - Matemáticas III',
    subject: 'Matemáticas III',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 05 - Edificio B',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '10:40 - 12:10 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 10, startMin: 40, endHour: 12, endMin: 10 },
    totalStudents: 30,
    students: students3A
  },
  {
    id: '3b-mat',
    grade: '3°',
    group: 'B',
    name: '3°B - Matemáticas III',
    subject: 'Matemáticas III',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 06 - Edificio B',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '10:40 - 12:10 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 10, startMin: 40, endHour: 12, endMin: 10 },
    totalStudents: 30,
    students: students3B
  },

  // --- PROFE RICARDO: SABERES Y PENSAMIENTO CIENTÍFICO (CIENCIAS) ---
  {
    id: '1a-cie',
    grade: '1°',
    group: 'A',
    name: '1°A - Ciencias I (Biología)',
    subject: 'Ciencias I (Biología)',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 01 - Edificio A',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '07:00 - 08:40 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 7, startMin: 0, endHour: 8, endMin: 40 },
    totalStudents: 30,
    students: students1A
  },
  {
    id: '1b-cie',
    grade: '1°',
    group: 'B',
    name: '1°B - Ciencias I (Biología)',
    subject: 'Ciencias I (Biología)',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 02 - Edificio A',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '08:40 - 10:20 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 8, startMin: 40, endHour: 10, endMin: 20 },
    totalStudents: 30,
    students: students1B
  },
  {
    id: '2a-cie',
    grade: '2°',
    group: 'A',
    name: '2°A - Ciencias II (Física)',
    subject: 'Ciencias II (Física)',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 03 - Edificio A',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '10:40 - 12:10 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 10, startMin: 40, endHour: 12, endMin: 10 },
    totalStudents: 30,
    students: students2A
  },
  {
    id: '2b-cie',
    grade: '2°',
    group: 'B',
    name: '2°B - Ciencias II (Física)',
    subject: 'Ciencias II (Física)',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 04 - Edificio A',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '12:10 - 13:40 hrs (Mar/Jue)',
    scheduleRule: { days: [2, 4], startHour: 12, startMin: 10, endHour: 13, endMin: 40 },
    totalStudents: 30,
    students: students2B
  },
  {
    id: '3a-cie',
    grade: '3°',
    group: 'A',
    name: '3°A - Ciencias III (Química)',
    subject: 'Ciencias III (Química)',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 05 - Edificio B',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '12:10 - 13:40 hrs (Lun/Mié)',
    scheduleRule: { days: [1, 3], startHour: 12, startMin: 10, endHour: 13, endMin: 40 },
    totalStudents: 30,
    students: students3A
  },
  {
    id: '3b-cie',
    grade: '3°',
    group: 'B',
    name: '3°B - Ciencias III (Química)',
    subject: 'Ciencias III (Química)',
    campoFormativo: 'Saberes y Pensamiento Científico',
    classroom: 'Aula 06 - Edificio B',
    teacherId: 'usr_1',
    teacherName: 'Profe Ricardo',
    schedule: '12:10 - 13:40 hrs (Vie)',
    scheduleRule: { days: [5], startHour: 12, startMin: 10, endHour: 13, endMin: 40 },
    totalStudents: 30,
    students: students3B
  }
];

/**
 * Smart CDMX Time Matching Algorithm
 * Given a Date object (or simulated time), determines which group is currently in session or upcoming.
 */

export function detectActiveGroupByTime(dateObj = new Date(), teacherName = null, groupsList = mockGroups) {
  const cdmxString = dateObj.toLocaleString('en-US', { timeZone: 'America/Mexico_City' });
  const cdmxDate = new Date(cdmxString);
  
  const day = cdmxDate.getDay(); 
  const hour = cdmxDate.getHours();
  const min = cdmxDate.getMinutes();
  const currentMinutes = hour * 60 + min;

  const candidateGroups = (teacherName && groupsList)
    ? groupsList.filter(g => !g.teacherName || g.teacherName === teacherName)
    : (groupsList || mockGroups);

  const pool = candidateGroups.length > 0 ? candidateGroups : (groupsList || mockGroups);

  for (const g of pool) {
    const rules = g.scheduleRules || (g.scheduleRule ? [g.scheduleRule] : []);
    for (const rule of rules) {
      if (rule.days && rule.days.includes(day)) {
        const startMin = rule.startHour * 60 + rule.startMin;
        const endMin = rule.endHour * 60 + rule.endMin;
        if (currentMinutes >= startMin && currentMinutes <= endMin) {
          return { group: g, matchType: 'exact', cdmxTime: cdmxDate };
        }
      }
    }
  }

  let todayClasses = [];
  for (const g of pool) {
    const rules = g.scheduleRules || (g.scheduleRule ? [g.scheduleRule] : []);
    for (const rule of rules) {
      if (rule.days && rule.days.includes(day)) {
        todayClasses.push({ group: g, rule });
      }
    }
  }

  if (todayClasses.length > 0) {
    const upcoming = todayClasses.find(c => (c.rule.startHour * 60 + c.rule.startMin) >= currentMinutes);
    return { group: upcoming ? upcoming.group : todayClasses[0].group, matchType: 'today', cdmxTime: cdmxDate };
  }

  return { group: pool[0] || mockGroups[0], matchType: 'nearby', cdmxTime: cdmxDate };
}
    }
  }

  // 2. If not strictly in session, find upcoming class today or first of today for this teacher
  const todayClasses = pool.filter(g => g.scheduleRule && g.scheduleRule.days && g.scheduleRule.days.includes(day));
  if (todayClasses.length > 0) {
    const upcoming = todayClasses.find(g => (g.scheduleRule.startHour * 60 + g.scheduleRule.startMin) >= currentMinutes);
    return { group: upcoming || todayClasses[0], matchType: 'today', cdmxTime: cdmxDate };
  }

  // 3. Fallback to first group in the teacher's pool
  return { group: pool[0] || mockGroups[0], matchType: 'nearby', cdmxTime: cdmxDate };
}

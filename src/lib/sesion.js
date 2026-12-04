// Sesión del docente y sus clases, servidas por el backend (datos del admin).
import { API_BASE_URL } from './apiBase';

async function pedir(method, path, body) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
    cache: 'no-store',
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Convierte el usuario del backend al formato que usa la app.
const aUsuarioApp = (u) => ({ id: u.personal_id, name: u.nombre, matricula: u.matricula, email: u.usuario, role: 'teacher' });

export async function iniciarSesion(usuario, password) {
  return aUsuarioApp(await pedir('POST', '/api/app/auth/login', { usuario, password }));
}

// Devuelve el usuario si hay sesión abierta, o null.
export async function sesionActual() {
  try {
    return aUsuarioApp(await pedir('GET', '/api/app/auth/me'));
  } catch {
    return null;
  }
}

export const cerrarSesion = () => pedir('POST', '/api/app/auth/logout').catch(() => null);

const titleCase = (str) => str.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

const DIAS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
const hm = (t) => t.split(':').map(Number);

// Estado inicial de un alumno en la app (lo que antes generaba mockGroups).
const alumnoBase = (a, i) => ({
  id: `al-${a.id}`,
  alumnoId: a.id,
  matricula: a.matricula,
  participacionesPrevias: a.participaciones || 0,
  name: `${titleCase(`${a.apellido_paterno} ${a.apellido_materno}`.trim())}, ${titleCase(a.nombres)}`,
  listNumber: i + 1,
  avatar: '🎓',
  socialNote: '',
  attendance: 'present',
  mood: 'normal',
  performance: 'normal',
  teacherNote: '',
  sosReported: false,
  status: 'ok',
  parentVisibility: { grades: true, behavior: true, achievements: true, socialNotes: false, aiAlerts: false },
  historicalAverages: { attendance: 100, grade: '—' },
  comments: [],
});

// Campos fijos que siempre vienen del admin; el resto (historial, notas…) se conserva de lo guardado.
const FIJOS = new Set(['id', 'alumnoId', 'matricula', 'name', 'listNumber', 'participacionesPrevias']);

/**
 * Clases del docente en el formato de grupo de la app. `guardados` son los
 * grupos que la app ya había guardado (asistencias, notas) para conservarlos.
 */
export async function cargarClases(usuario, guardados) {
  const clases = await pedir('GET', '/api/app/clases');
  const previos = new Map();
  for (const g of guardados || []) for (const s of g.students || []) previos.set(s.id, s);

  return clases.map((c) => {
    const scheduleRules = c.horario.map((h) => {
      const [sh, sm] = hm(h.inicio);
      const [eh, em] = hm(h.fin);
      return { days: [h.dia], startHour: sh, startMin: sm, endHour: eh, endMin: em };
    });
    const students = c.alumnos.map((a, i) => {
      const base = alumnoBase(a, i);
      const prev = previos.get(base.id);
      if (!prev) return base;
      const conservado = Object.fromEntries(Object.entries(prev).filter(([k]) => !FIJOS.has(k)));
      return { ...base, ...conservado };
    });
    return {
      id: `asig-${c.asignacion_id}`,
      grupoId: c.grupo_id,
      grade: `${c.grado}°`,
      group: c.letra,
      name: `${c.grado}°${c.letra} - ${c.materia}`,
      subject: c.materia,
      campoFormativo: c.campo_formativo,
      classroom: c.aula || `Aula ${c.grado}${c.letra}`,
      teacherId: usuario.id,
      teacherName: usuario.name,
      schedule: c.horario.map((h) => `${DIAS[h.dia]} ${h.inicio} - ${h.fin}`).join(' / ') || 'Sin horario',
      scheduleRules,
      totalStudents: students.length,
      students,
    };
  });
}

// ─── Bitácora del alumno ───────────────────────────────────────────
// Cada registro del docente se guarda como evento en el perfil del alumno.
// Se encolan en el teléfono y se envían en lote; si no hay red, se reintenta.
const COLA = 'edunem_bitacora_pendiente';
const leerCola = () => { try { return JSON.parse(localStorage.getItem(COLA) || '[]'); } catch { return []; } };
const guardarCola = (c) => { try { localStorage.setItem(COLA, JSON.stringify(c)); } catch { /* sin almacenamiento */ } };
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Traduce los cambios que hace la app sobre un alumno a eventos de la bitácora.
export function eventosDesdeCambios(cambios, previo = {}) {
  const ev = [];
  if ('attendance' in cambios && cambios.attendance !== previo.attendance) {
    ev.push({ tipo: 'asistencia', datos: { valor: cambios.attendance } });
  }
  if ('participations' in cambios && cambios.participations !== (previo.participations || 0)) {
    ev.push({ tipo: 'participacion', datos: { valor: cambios.participations } });
  }
  if ('homework' in cambios && cambios.homework !== previo.homework) {
    ev.push({ tipo: 'tarea', datos: { valor: cambios.homework } });
  }
  const reaccion = ['mood', 'performance', 'reaction'].some((k) => k in cambios && cambios[k] !== previo[k]);
  if (reaccion && (cambios.reaction || (cambios.mood && cambios.mood !== 'normal') || (cambios.performance && cambios.performance !== 'normal'))) {
    ev.push({ tipo: 'reaccion', datos: { mood: cambios.mood, performance: cambios.performance, reaction: cambios.reaction } });
  }
  if (typeof cambios.teacherNote === 'string' && cambios.teacherNote.trim() && cambios.teacherNote.trim() !== (previo.teacherNote || '').trim()) {
    ev.push({ tipo: 'nota', datos: { texto: cambios.teacherNote.trim() } });
  }
  if (cambios.sosReported) ev.push({ tipo: 'sos', datos: { motivo: cambios.sosMotivo || '' } });
  if (('gradeRubric' in cambios || 'gradeNumber' in cambios) && (cambios.gradeRubric || cambios.gradeNumber)) {
    ev.push({ tipo: 'evaluacion', datos: { rubrica: cambios.gradeRubric, calificacion: cambios.gradeNumber } });
  }
  if ('finalPeriodGrade' in cambios && cambios.finalPeriodGrade !== undefined && cambios.finalPeriodGrade !== '') {
    ev.push({ tipo: 'calificacion_periodo', datos: { calificacion: cambios.finalPeriodGrade, comentario: cambios.finalPeriodComment } });
  }
  return ev;
}

export function registrarEventos(eventos, { alumnoId, asignacionId }) {
  if (!eventos.length || !alumnoId || !asignacionId) return;
  const cola = leerCola();
  for (const e of eventos) {
    cola.push({ ...e, cliente_id: nuevoId(), alumno_id: alumnoId, asignacion_id: asignacionId, fecha: hoy() });
  }
  guardarCola(cola);
  enviarBitacora();
}

let enviando = false;
export async function enviarBitacora() {
  const cola = leerCola();
  if (enviando || !cola.length || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  enviando = true;
  try {
    const lote = cola.slice(0, 200);
    const r = await pedir('POST', '/api/app/eventos', { eventos: lote });
    // Aceptados y rechazados (alumno ya no está en tus clases) salen de la cola.
    const listos = new Set([...(r.aceptados || []), ...(r.rechazados || [])]);
    guardarCola(leerCola().filter((e) => !listos.has(e.cliente_id)));
  } catch {
    // Sin red o sin sesión: se queda en la cola y se reintenta después.
  } finally {
    enviando = false;
  }
}

export function iniciarEnvioBitacora() {
  enviarBitacora();
  const t = setInterval(enviarBitacora, 30000);
  window.addEventListener('online', enviarBitacora);
  return () => { clearInterval(t); window.removeEventListener('online', enviarBitacora); };
}

// Perfil del alumno visible para el docente (tutores, alertas, su bitácora).
export const perfilAlumno = (alumnoId) => pedir('GET', `/api/app/alumnos/${alumnoId}/perfil`);

// ─── Evaluación continua (requiere conexión) ───────────────────────
export const evaluacionApi = {
  sesiones: (asig) => pedir('GET', `/api/app/asignaciones/${asig}/sesiones`),
  abrirSesion: (asig, fecha) => pedir('POST', `/api/app/asignaciones/${asig}/sesiones`, fecha ? { fecha } : {}),
  sesion: (id) => pedir('GET', `/api/app/sesiones/${id}`),
  guardarSesion: (id, datos) => pedir('PUT', `/api/app/sesiones/${id}`, datos),
  alumnoSesion: (id, alumnoId, datos) => pedir('PUT', `/api/app/sesiones/${id}/alumnos/${alumnoId}`, datos),
  actividades: (asig) => pedir('GET', `/api/app/asignaciones/${asig}/actividades`),
  crearActividad: (asig, datos) => pedir('POST', `/api/app/asignaciones/${asig}/actividades`, datos),
  actividad: (id) => pedir('GET', `/api/app/actividades/${id}`),
  editarActividad: (id, datos) => pedir('PUT', `/api/app/actividades/${id}`, datos),
  borrarActividad: (id) => pedir('DELETE', `/api/app/actividades/${id}`),
  guardarResultados: (id, resultados) => pedir('PUT', `/api/app/actividades/${id}/resultados`, { resultados }),
  criterios: (asig) => pedir('GET', `/api/app/asignaciones/${asig}/criterios`),
  guardarCriterios: (asig, criterios) => pedir('PUT', `/api/app/asignaciones/${asig}/criterios`, { criterios }),
  avisosCierre: () => pedir('GET', '/api/app/avisos-cierre'),
  cerrarPeriodo: (asig, datos) => pedir('POST', `/api/app/asignaciones/${asig}/cierres`, datos),
  ajustar: (asig, datos) => pedir('PUT', `/api/app/asignaciones/${asig}/ajustes`, datos),
  evaluacion: (asig, { periodo, alumno } = {}) => {
    const q = new URLSearchParams();
    if (periodo) q.set('periodo', periodo);
    if (alumno) q.set('alumno', alumno);
    return pedir('GET', `/api/app/asignaciones/${asig}/evaluacion?${q}`);
  },
};

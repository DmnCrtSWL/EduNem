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
const FIJOS = new Set(['id', 'alumnoId', 'matricula', 'name', 'listNumber']);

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

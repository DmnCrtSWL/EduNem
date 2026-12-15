const BASE = `${import.meta.env.BASE_URL.replace(/admin\/$/, '')}api/admin`

export class ApiError extends Error {}

export async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  })
  // Sesión vencida: avisa a la app para que muestre el login.
  if (res.status === 401 && !url.startsWith('/auth/')) window.dispatchEvent(new Event('sesion-expirada'))
  if (res.status === 204) return null as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || `Error ${res.status}`)
  return data as T
}

export const get = <T,>(url: string) => api<T>('GET', url)

// ─── Tipos ──────────────────────────────────────────────────────────
export interface Nombre {
  apellido_paterno: string
  apellido_materno: string
  nombres: string
}

export interface Rol { id: number; clave: string; nombre: string }

export interface Personal extends Nombre {
  id: number
  activo: boolean
  roles: Rol[]
  matricula: string
  correo: string | null
  telefono: string
  acceso_admin: boolean
}

export interface Usuario { id: number; usuario: string; nombre: string; matricula: string | null }

export interface Alumno extends Nombre {
  id: number
  matricula: string
  generacion: number
  estatus: 'activo' | 'baja' | 'egresado'
  grupo_id?: number | null
  grado?: number | null
  letra?: string | null
  numero_lista?: number
}

export interface Ciclo { id: number; nombre: string; anio_inicio: number; activo: boolean }

export interface Resumen {
  ciclo: Ciclo
  personal: number
  alumnos: number
  grupos: number
  sin_grupo: number
}

export interface Grupo {
  id: number
  grado: number
  letra: string
  aula: string
  total_alumnos: number
  materias_asignadas: number
  materias_total: number
}

export interface MateriaGrupo {
  materia_id: number
  nombre: string
  clave: string
  campo_formativo: string
  asignacion_id: number | null
  personal_id: number | null
  docente: string | null
  horario: { dia: number; inicio: string; fin: string }[]
}

export interface GrupoDetalle extends Grupo {
  ciclo: string
  generacion: number
  alumnos: Alumno[]
  materias: MateriaGrupo[]
  materias_disponibles: { id: number; nombre: string; clave: string; campo_formativo: string }[]
}

export interface FilaImportacion extends Partial<Nombre> {
  linea: string
  matricula?: string | null
  otro_grupo?: string
  estado: 'nuevo' | 'existente' | 'ya_inscrito' | 'en_otro_grupo' | 'duplicada' | 'invalida'
}

export const nombreCompleto = (p: Nombre) =>
  [p.apellido_paterno, p.apellido_materno, p.nombres].filter(Boolean).join(' ')

export const DIAS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie']

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle, BookOpen, CalendarX, ClipboardList, HeartPulse, Home, MessageSquare, Phone, Plus,
  ShieldAlert, Smile, Star, UserRound,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDelete, Empty, NombreFields, Panel, useData } from '@/components/app/shared'
import { api, get, type Alumno, type Nombre } from '@/lib/api'
import { cn } from '@/lib/utils'

// ─── Tipos ──────────────────────────────────────────────────────────
type Ficha = Record<string, string | number | boolean | null>
interface Tutor {
  id: number
  nombre: string
  parentesco: string
  telefono: string
  telefono_alt: string
  correo: string
  ocupacion: string
  vive_con_alumno: boolean
  autorizado_recoger: boolean
  contacto_emergencia: boolean
}
interface Resumen {
  clases_registradas: number
  faltas: number
  retardos: number
  tareas_entregadas: number
  tareas_faltantes: number
  notas: number
  sos: number
  sos_30d: number
  reacciones_atencion_30d: number
  seguimientos_ts: number
  asistencia_pct: number | null
}
interface Evento {
  id: string
  tipo: string
  datos: Record<string, string>
  fecha: string
  creado_en: string
  autor: string
  materia: string | null
  grado: number | null
  letra: string | null
}
interface Perfil {
  alumno: Alumno
  ficha: Ficha | null
  tutores: Tutor[]
  historial: { ciclo: string; activo: boolean; grupo_id: number; grado: number; letra: string }[]
  docentes: { materia: string; docente: string | null }[]
  resumen: Resumen
  calificaciones: Calificacion[]
}

interface Calificacion {
  ciclo: string; periodo_id: number; periodo: string; materia: string; grado: number; letra: string
  cerrado_en: string; firmado_por: string | null; final: number | null; final_ajustado: boolean
  rubros: { nombre: string; porcentaje: number; promedio: number | null }[]
}

const ESTATUS: Record<Alumno['estatus'], string> = { activo: 'Activo', baja: 'Baja', egresado: 'Egresado' }

// ─── Página ─────────────────────────────────────────────────────────
export default function AlumnoPerfil({ id }: { id: number }) {
  const { data: p, reload, error } = useData(() => get<Perfil>(`/alumnos/${id}/perfil`), [id])
  if (error) return <Panel><Empty icon={<UserRound className="size-5" />} title="No se encontró el alumno" /></Panel>
  if (!p) return null
  const a = p.alumno
  const actual = p.historial.find((h) => h.activo)
  const r = p.resumen
  const alertaSalud = [p.ficha?.alerta_docentes, p.ficha?.alergias && `Alergias: ${p.ficha.alergias}`].filter(Boolean).join(' · ')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
            {(a.nombres[0] ?? '') + (a.apellido_paterno[0] ?? '')}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{a.nombres} {a.apellido_paterno} {a.apellido_materno}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono">{a.matricula}</span>
              <span>·</span>
              <span>Generación {a.generacion}</span>
              {actual && <Badge variant="secondary">{actual.grado}°{actual.letra}</Badge>}
              {a.estatus !== 'activo' && <Badge variant="outline">{ESTATUS[a.estatus]}</Badge>}
              {p.ficha?.taller && <Badge variant="outline">{String(p.ficha.taller)}</Badge>}
            </div>
          </div>
        </div>
      </div>

      {alertaSalud && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {alertaSalud}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Asistencia" valor={r.asistencia_pct == null ? '—' : `${r.asistencia_pct}%`} sub={`${r.clases_registradas} clases`} />
        <Stat label="Faltas" valor={r.faltas} sub={r.retardos ? `${r.retardos} retardos` : undefined} alerta={r.faltas >= 3} />
        <Stat label="Tareas" valor={`${r.tareas_entregadas}/${r.tareas_entregadas + r.tareas_faltantes}`} sub="entregadas" />
        <Stat label="Notas docentes" valor={r.notas} />
        <Stat label="SOS" valor={r.sos} sub={r.sos_30d ? `${r.sos_30d} este mes` : undefined} alerta={r.sos_30d > 0} />
        <Stat label="Seguimientos TS" valor={r.seguimientos_ts} />
      </div>

      <Tabs defaultValue="ficha" className="gap-4">
        <TabsList className="glass h-10 rounded-full p-1">
          <TabsTrigger value="ficha" className="rounded-full px-4">Ficha</TabsTrigger>
          <TabsTrigger value="tutores" className="rounded-full px-4">Tutores <span className="ml-1.5 text-muted-foreground tabular-nums">{p.tutores.length}</span></TabsTrigger>
          <TabsTrigger value="bitacora" className="rounded-full px-4">Bitácora</TabsTrigger>
          <TabsTrigger value="trayectoria" className="rounded-full px-4">Trayectoria</TabsTrigger>
        </TabsList>
        <TabsContent value="ficha"><FichaForm alumno={a} ficha={p.ficha} onSaved={reload} /></TabsContent>
        <TabsContent value="tutores"><Tutores alumnoId={a.id} tutores={p.tutores} onChange={reload} /></TabsContent>
        <TabsContent value="bitacora"><Bitacora alumnoId={a.id} onChange={reload} /></TabsContent>
        <TabsContent value="trayectoria"><Trayectoria p={p} /></TabsContent>
      </Tabs>
    </div>
  )
}

function Stat({ label, valor, sub, alerta }: { label: string; valor: ReactNode; sub?: string; alerta?: boolean }) {
  return (
    <div className={cn('rounded-2xl border bg-white/60 px-4 py-3', alerta ? 'border-amber-500/40' : 'border-white/80')}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-xl font-semibold tabular-nums', alerta && 'text-amber-700')}>{valor}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

// ─── Ficha ──────────────────────────────────────────────────────────
function Seccion({ icon, titulo, children }: { icon: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <Panel className="p-5">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">{icon} {titulo}</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </Panel>
  )
}

function Campo({ label, children, ancho }: { label: string; children: ReactNode; ancho?: boolean }) {
  return <div className={cn('grid gap-1.5', ancho && 'sm:col-span-2 lg:col-span-3')}><Label className="text-xs">{label}</Label>{children}</div>
}

function SiNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean | null) => void }) {
  return (
    <div className="flex gap-1 rounded-xl border bg-white/70 p-1">
      {([['Sí', true], ['No', false], ['—', null]] as const).map(([l, v]) => (
        <button key={l} type="button" onClick={() => onChange(v)}
          className={cn('flex-1 rounded-lg py-1.5 text-sm transition-colors', value === v ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
          {l}
        </button>
      ))}
    </div>
  )
}

function FichaForm({ alumno, ficha, onSaved }: { alumno: Alumno; ficha: Ficha | null; onSaved: () => void }) {
  const [f, setF] = useState<Ficha>(ficha ?? {})
  const [nombre, setNombre] = useState<Nombre>(alumno)
  const [estatus, setEstatus] = useState(alumno.estatus)
  const [guardando, setGuardando] = useState(false)
  useEffect(() => { setF(ficha ?? {}) }, [ficha])

  const t = (k: string) => (f[k] as string) ?? ''
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  async function guardar() {
    setGuardando(true)
    try {
      await api('PUT', `/alumnos/${alumno.id}`, { ...nombre, estatus })
      await api('PUT', `/alumnos/${alumno.id}/ficha`, f)
      toast.success('Ficha guardada')
      onSaved()
    } catch (e) { toast.error((e as Error).message) }
    setGuardando(false)
  }

  return (
    <div className="space-y-4">
      <Seccion icon={<UserRound className="size-4" />} titulo="Datos personales">
        <div className="sm:col-span-2 lg:col-span-3"><NombreFields value={nombre} onChange={setNombre} /></div>
        <Campo label="CURP"><Input value={t('curp')} onChange={set('curp')} className="font-mono uppercase" maxLength={18} /></Campo>
        <Campo label="Fecha de nacimiento"><Input type="date" value={t('fecha_nacimiento')} onChange={set('fecha_nacimiento')} /></Campo>
        <Campo label="Sexo">
          <Select value={t('sexo') || 'ns'} onValueChange={(v) => setF({ ...f, sexo: v === 'ns' ? '' : v })}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ns">Sin especificar</SelectItem>
              <SelectItem value="F">Mujer</SelectItem>
              <SelectItem value="M">Hombre</SelectItem>
              <SelectItem value="X">No binario</SelectItem>
            </SelectContent>
          </Select>
        </Campo>
        <Campo label="Domicilio" ancho><Input value={t('domicilio')} onChange={set('domicilio')} /></Campo>
        <Campo label="Colonia"><Input value={t('colonia')} onChange={set('colonia')} /></Campo>
        <Campo label="Código postal"><Input value={t('codigo_postal')} onChange={set('codigo_postal')} maxLength={5} /></Campo>
        <Campo label="Taller"><Input value={t('taller')} onChange={set('taller')} placeholder="Informática, Contabilidad…" /></Campo>
        <Campo label="Estatus">
          <Select value={estatus} onValueChange={(v) => setEstatus(v as Alumno['estatus'])}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(ESTATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </Campo>
      </Seccion>

      <Seccion icon={<HeartPulse className="size-4" />} titulo="Salud">
        <Campo label="Alergias"><Input value={t('alergias')} onChange={set('alergias')} /></Campo>
        <Campo label="Enfermedades o condiciones"><Input value={t('enfermedades')} onChange={set('enfermedades')} /></Campo>
        <Campo label="Medicamentos"><Input value={t('medicamentos')} onChange={set('medicamentos')} /></Campo>
        <Campo label="Discapacidad / BAP"><Input value={t('discapacidad_bap')} onChange={set('discapacidad_bap')} placeholder="Barreras para el aprendizaje" /></Campo>
        <Campo label="Servicio médico"><Input value={t('servicio_medico')} onChange={set('servicio_medico')} placeholder="IMSS, ISSSTE, IMSS-Bienestar…" /></Campo>
        <Campo label="Tipo de sangre"><Input value={t('tipo_sangre')} onChange={set('tipo_sangre')} maxLength={4} /></Campo>
        <Campo label="Alerta visible para docentes" ancho>
          <Input value={t('alerta_docentes')} onChange={set('alerta_docentes')} placeholder="Lo que todo docente debe saber, p. ej. “Usa lentes, sentarlo adelante”" />
        </Campo>
      </Seccion>

      <Seccion icon={<Home className="size-4" />} titulo="Entorno familiar">
        <Campo label="Vive con"><Input value={t('vive_con')} onChange={set('vive_con')} placeholder="Ambos padres, madre, abuelos…" /></Campo>
        <Campo label="Número de hermanos"><Input type="number" min={0} value={t('num_hermanos')} onChange={set('num_hermanos')} /></Campo>
        <Campo label="Beca"><Input value={t('beca')} onChange={set('beca')} placeholder="Benito Juárez…" /></Campo>
        <Campo label="Internet en casa"><SiNo value={f.internet_en_casa as boolean | null ?? null} onChange={(v) => setF({ ...f, internet_en_casa: v })} /></Campo>
        <Campo label="Computadora en casa"><SiNo value={f.computadora as boolean | null ?? null} onChange={(v) => setF({ ...f, computadora: v })} /></Campo>
        <Campo label="Trabaja"><SiNo value={f.trabaja as boolean | null ?? null} onChange={(v) => setF({ ...f, trabaja: v })} /></Campo>
        <Campo label="Situación familiar" ancho><Textarea rows={2} value={t('situacion_familiar')} onChange={set('situacion_familiar')} /></Campo>
      </Seccion>

      <Seccion icon={<ClipboardList className="size-4" />} titulo="Observaciones de Trabajo Social">
        <Campo label="Observaciones generales (solo Trabajo Social y Dirección)" ancho>
          <Textarea rows={3} value={t('observaciones_ts')} onChange={set('observaciones_ts')} />
        </Campo>
      </Seccion>

      <div className="sticky bottom-4 flex justify-end">
        <Button size="lg" onClick={guardar} disabled={guardando} className="shadow-lg">Guardar ficha</Button>
      </div>
    </div>
  )
}

// ─── Tutores ────────────────────────────────────────────────────────
const TUTOR_VACIO = {
  nombre: '', parentesco: '', telefono: '', telefono_alt: '', correo: '', ocupacion: '',
  vive_con_alumno: true, autorizado_recoger: true, contacto_emergencia: false,
}

function Tutores({ alumnoId, tutores, onChange }: { alumnoId: number; tutores: Tutor[]; onChange: () => void }) {
  const [editando, setEditando] = useState<Tutor | 'nuevo' | null>(null)
  const [borrando, setBorrando] = useState<Tutor | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setEditando('nuevo')}><Plus /> Agregar tutor</Button></div>
      {tutores.length === 0 ? (
        <Panel><Empty icon={<Phone className="size-5" />} title="Sin tutores registrados" /></Panel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {tutores.map((t) => (
            <button key={t.id} onClick={() => setEditando(t)} className="glass rounded-2xl p-5 text-left transition-colors hover:bg-white/80">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{t.nombre}</p>
                  <p className="text-sm text-muted-foreground">{t.parentesco || 'Tutor'}{t.ocupacion ? ` · ${t.ocupacion}` : ''}</p>
                </div>
                {t.contacto_emergencia && <Badge>Emergencia</Badge>}
              </div>
              <div className="mt-3 space-y-1 text-sm">
                {t.telefono && <p className="flex items-center gap-2"><Phone className="size-3.5 text-muted-foreground" /> {t.telefono}{t.telefono_alt ? ` · ${t.telefono_alt}` : ''}</p>}
                {t.correo && <p className="text-muted-foreground">{t.correo}</p>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.vive_con_alumno && <Badge variant="secondary">Vive con el alumno</Badge>}
                {t.autorizado_recoger && <Badge variant="secondary">Puede recogerlo</Badge>}
              </div>
            </button>
          ))}
        </div>
      )}
      {editando && (
        <TutorDialog alumnoId={alumnoId} tutor={editando === 'nuevo' ? null : editando}
          onClose={() => setEditando(null)} onSaved={() => { setEditando(null); onChange() }}
          onDelete={(t) => { setEditando(null); setBorrando(t) }} />
      )}
      <ConfirmDelete open={!!borrando} onOpenChange={(o) => !o && setBorrando(null)}
        title="¿Eliminar tutor?" description={borrando?.nombre ?? ''}
        onConfirm={async () => { if (borrando) { await api('DELETE', `/tutores/${borrando.id}`); onChange() } setBorrando(null) }} />
    </div>
  )
}

function TutorDialog({ alumnoId, tutor, onClose, onSaved, onDelete }: {
  alumnoId: number; tutor: Tutor | null; onClose: () => void; onSaved: () => void; onDelete: (t: Tutor) => void
}) {
  const [t, setT] = useState<Omit<Tutor, 'id'>>(tutor ?? TUTOR_VACIO)
  const set = (k: keyof typeof t) => (e: React.ChangeEvent<HTMLInputElement>) => setT({ ...t, [k]: e.target.value })
  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    try {
      if (tutor) await api('PUT', `/tutores/${tutor.id}`, t)
      else await api('POST', `/alumnos/${alumnoId}/tutores`, t)
      toast.success('Tutor guardado')
      onSaved()
    } catch (err) { toast.error((err as Error).message) }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={guardar} className="space-y-5">
          <DialogHeader><DialogTitle>{tutor ? 'Editar tutor' : 'Agregar tutor'}</DialogTitle></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Nombre completo" ancho><Input value={t.nombre} onChange={set('nombre')} autoFocus required /></Campo>
            <Campo label="Parentesco"><Input value={t.parentesco} onChange={set('parentesco')} placeholder="Madre, padre, abuela…" /></Campo>
            <Campo label="Ocupación"><Input value={t.ocupacion} onChange={set('ocupacion')} /></Campo>
            <Campo label="Teléfono"><Input type="tel" value={t.telefono} onChange={set('telefono')} /></Campo>
            <Campo label="Teléfono alterno"><Input type="tel" value={t.telefono_alt} onChange={set('telefono_alt')} /></Campo>
            <Campo label="Correo" ancho><Input type="email" value={t.correo} onChange={set('correo')} /></Campo>
          </div>
          <div className="space-y-2.5">
            {([['vive_con_alumno', 'Vive con el alumno'], ['autorizado_recoger', 'Autorizado para recogerlo'], ['contacto_emergencia', 'Contacto de emergencia']] as const).map(([k, l]) => (
              <label key={k} className="flex cursor-pointer items-center gap-3 text-sm">
                <Checkbox checked={t[k]} onCheckedChange={(c) => setT({ ...t, [k]: !!c })} /> {l}
              </label>
            ))}
          </div>
          <DialogFooter className="sm:justify-between">
            {tutor ? <Button type="button" variant="destructive" onClick={() => onDelete(tutor)}>Eliminar</Button> : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
              <Button type="submit">Guardar</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Bitácora ───────────────────────────────────────────────────────
const TIPO: Record<string, { label: string; icon: ReactNode; tono: string }> = {
  asistencia: { label: 'Asistencia', icon: <CalendarX className="size-3.5" />, tono: 'bg-sky-500/10 text-sky-700' },
  reaccion: { label: 'Reacción', icon: <Smile className="size-3.5" />, tono: 'bg-blue-500/10 text-blue-700' },
  nota: { label: 'Nota', icon: <MessageSquare className="size-3.5" />, tono: 'bg-indigo-500/10 text-indigo-700' },
  tarea: { label: 'Tarea', icon: <BookOpen className="size-3.5" />, tono: 'bg-cyan-500/10 text-cyan-700' },
  sos: { label: 'SOS', icon: <ShieldAlert className="size-3.5" />, tono: 'bg-red-500/10 text-red-700' },
  evaluacion: { label: 'Evaluación', icon: <Star className="size-3.5" />, tono: 'bg-violet-500/10 text-violet-700' },
  calificacion_periodo: { label: 'Calificación', icon: <Star className="size-3.5" />, tono: 'bg-violet-500/10 text-violet-700' },
  seguimiento_ts: { label: 'Trabajo Social', icon: <ClipboardList className="size-3.5" />, tono: 'bg-amber-500/10 text-amber-700' },
}

const MOOD: Record<string, string> = { normal: 'Normal', energetic: 'Activo', sad: 'Bajo ánimo' }
const PERF: Record<string, string> = { normal: 'Normal', excellent: 'Destacado', doubts: 'Con dudas', difficulty: 'Dificultad mayor' }

function describir(e: Evento): string {
  const d = e.datos
  switch (e.tipo) {
    case 'asistencia': return d.valor === 'absent' ? 'Falta' : d.valor === 'late' ? 'Retardo' : 'Presente'
    case 'tarea': return d.valor === 'delivered' ? 'Entregó la tarea' : d.valor === 'missing' ? 'No entregó la tarea' : 'Tarea sin registrar'
    case 'reaccion': return [d.reaction, d.mood && `Ánimo: ${MOOD[d.mood] ?? d.mood}`, d.performance && `Desempeño: ${PERF[d.performance] ?? d.performance}`].filter(Boolean).join(' · ')
    case 'nota': return d.texto
    case 'sos': return d.motivo ? `Reporte SOS: ${d.motivo}` : 'Reporte SOS enviado'
    case 'evaluacion': return [d.rubrica, d.calificacion].filter(Boolean).join(' · ')
    case 'calificacion_periodo': return `Calificación ${d.calificacion}${d.comentario ? ` · ${d.comentario}` : ''}`
    case 'seguimiento_ts': return `${d.categoria ? `${d.categoria}: ` : ''}${d.texto}`
    default: return JSON.stringify(d)
  }
}

const CATEGORIAS_TS = ['Entrevista con tutor', 'Entrevista con alumno', 'Canalización', 'Visita domiciliaria', 'Acuerdo', 'Seguimiento', 'Otro']

function Bitacora({ alumnoId, onChange }: { alumnoId: number; onChange: () => void }) {
  const { data: eventos, reload } = useData(() => get<Evento[]>(`/alumnos/${alumnoId}/eventos?limite=300`), [alumnoId])
  const [filtro, setFiltro] = useState('todos')
  const [categoria, setCategoria] = useState(CATEGORIAS_TS[0])
  const [texto, setTexto] = useState('')

  const visibles = useMemo(() => (eventos || []).filter((e) => filtro === 'todos' || e.tipo === filtro), [eventos, filtro])
  const porFecha = useMemo(() => {
    const m = new Map<string, Evento[]>()
    for (const e of visibles) m.set(e.fecha, [...(m.get(e.fecha) || []), e])
    return [...m.entries()]
  }, [visibles])

  async function agregar() {
    try {
      await api('POST', `/alumnos/${alumnoId}/seguimiento`, { categoria, texto })
      setTexto('')
      toast.success('Seguimiento registrado')
      reload(); onChange()
    } catch (e) { toast.error((e as Error).message) }
  }

  const fechaLarga = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Panel className="p-5">
        <div className="mb-4 flex flex-wrap gap-1.5">
          {['todos', ...Object.keys(TIPO)].map((k) => (
            <button key={k} onClick={() => setFiltro(k)}
              className={cn('rounded-full px-3 py-1 text-xs transition-colors', filtro === k ? 'bg-primary text-primary-foreground' : 'bg-white/70 text-foreground/70 hover:text-foreground')}>
              {k === 'todos' ? 'Todo' : TIPO[k].label}
            </button>
          ))}
        </div>
        {eventos && visibles.length === 0 ? (
          <Empty icon={<ClipboardList className="size-5" />} title="Sin registros">
            Aquí aparecerá todo lo que los docentes registren en la app y el seguimiento de Trabajo Social.
          </Empty>
        ) : (
          <div className="space-y-6">
            {porFecha.map(([fecha, evs]) => (
              <div key={fecha}>
                <p className="mb-2 text-xs font-medium text-muted-foreground first-letter:uppercase">{fechaLarga(fecha)}</p>
                <div className="space-y-2">
                  {evs.map((e) => {
                    const t = TIPO[e.tipo] ?? { label: e.tipo, icon: null, tono: 'bg-muted' }
                    return (
                      <div key={e.id} className="flex gap-3 rounded-xl bg-white/60 px-3.5 py-2.5">
                        <span className={cn('mt-0.5 flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs', t.tono)}>{t.icon}{t.label}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm">{describir(e)}</p>
                          <p className="text-xs text-muted-foreground">
                            {e.autor}{e.materia ? ` · ${e.materia}` : ''}{e.grado ? ` · ${e.grado}°${e.letra}` : ''} · {new Date(e.creado_en).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel className="h-fit space-y-3 p-5">
        <p className="flex items-center gap-2 text-sm font-medium"><ClipboardList className="size-4" /> Registrar seguimiento</p>
        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger className="w-full bg-white/70"><SelectValue /></SelectTrigger>
          <SelectContent>{CATEGORIAS_TS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
        </Select>
        <Textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Qué se hizo, con quién y qué se acordó" className="bg-white/70" />
        <Button className="w-full" onClick={agregar} disabled={!texto.trim()}>Agregar a la bitácora</Button>
      </Panel>
    </div>
  )
}

// ─── Trayectoria ────────────────────────────────────────────────────
function Trayectoria({ p }: { p: Perfil }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel className="p-5">
        <h3 className="mb-4 text-sm font-medium text-muted-foreground">Grupos por ciclo</h3>
        <div className="space-y-2">
          {p.historial.map((h) => (
            <div key={h.ciclo} className="flex items-center justify-between rounded-xl bg-white/60 px-4 py-2.5">
              <span className="text-sm">{h.ciclo}</span>
              <Badge variant={h.activo ? 'default' : 'secondary'}>{h.grado}°{h.letra}</Badge>
            </div>
          ))}
          {!p.historial.length && <p className="text-sm text-muted-foreground">Sin grupos</p>}
        </div>
      </Panel>
      <Panel className="p-5">
        <h3 className="mb-4 text-sm font-medium text-muted-foreground">Docentes este ciclo</h3>
        <div className="space-y-2">
          {p.docentes.map((d) => (
            <div key={d.materia} className="flex items-center justify-between gap-3 rounded-xl bg-white/60 px-4 py-2.5 text-sm">
              <span>{d.materia}</span>
              <span className="text-muted-foreground">{d.docente ?? 'Sin docente'}</span>
            </div>
          ))}
          {!p.docentes.length && <p className="text-sm text-muted-foreground">Su grupo aún no tiene materias</p>}
        </div>
      </Panel>
      <Panel className="p-5 md:col-span-2">
        <h3 className="mb-4 text-sm font-medium text-muted-foreground">Calificaciones firmadas</h3>
        {p.calificaciones.length ? (
          <div className="space-y-2">
            {p.calificaciones.map((k) => (
              <div key={`${k.periodo_id}-${k.materia}`} className="flex items-center justify-between gap-4 rounded-xl bg-white/60 px-4 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{k.periodo} · {k.materia}</div>
                  <div className="text-xs text-muted-foreground">
                    {k.rubros.map((x) => `${x.nombre} ${x.promedio == null ? '—' : x.promedio.toFixed(1)}`).join(' · ')}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Ciclo {k.ciclo} · {k.grado}°{k.letra} · firmó {k.firmado_por ?? '—'} el{' '}
                    {new Date(k.cerrado_en).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>
                <span className={`text-xl font-semibold ${k.final == null ? 'text-muted-foreground' : k.final >= 8 ? 'text-emerald-700' : k.final >= 6 ? 'text-amber-700' : 'text-red-700'}`}>
                  {k.final == null ? '—' : k.final.toFixed(1)}{k.final_ajustado ? '•' : ''}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Aún no hay periodos cerrados y firmados por sus docentes.</p>
        )}
      </Panel>
    </div>
  )
}


import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { BookOpen, Clock, FileUp, Plus, School, Search, Trash2, UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDelete, Empty, PageHeader, Panel, useData } from '@/components/app/shared'
import {
  api, get, nombreCompleto, DIAS,
  type Alumno, type FilaImportacion, type Grupo, type GrupoDetalle, type MateriaGrupo, type Personal, type Resumen,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { navigate } from '@/lib/router'

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

// ═══ Lista de clases ═══════════════════════════════════════════════
export function Clases() {
  const { data: grupos, reload } = useData(() => get<Grupo[]>('/grupos'))
  const { data: resumen } = useData(() => get<Resumen>('/resumen'))
  const [creando, setCreando] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clases"
        meta={resumen && `Ciclo ${resumen.ciclo.nombre}`}
        actions={<Button onClick={() => setCreando(true)}><Plus /> Crear clase</Button>}
      />

      {grupos && grupos.length === 0 && (
        <Panel><Empty icon={<School className="size-5" />} title="Aún no hay clases en este ciclo">Crea 1°A, 2°B… y asígnales alumnos.</Empty></Panel>
      )}

      {[1, 2, 3].map((grado) => {
        const delGrado = (grupos || []).filter((g) => g.grado === grado)
        if (!delGrado.length) return null
        return (
          <section key={grado} className="space-y-3">
            <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">{grado}° grado</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {delGrado.map((g) => (
                <button
                  key={g.id}
                  onClick={() => navigate(`/clases/${g.id}`)}
                  className="glass group rounded-2xl p-5 text-left transition-all hover:-translate-y-0.5 hover:bg-white/80"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-4xl font-semibold tracking-tight">{g.grado}°{g.letra}</span>
                    {g.aula && <span className="text-xs text-muted-foreground">{g.aula}</span>}
                  </div>
                  <div className="mt-5 flex gap-6 text-sm">
                    <div><p className="text-xl font-medium tabular-nums">{g.total_alumnos}</p><p className="text-muted-foreground">alumnos</p></div>
                    <div><p className="text-xl font-medium tabular-nums">{g.materias_asignadas}<span className="text-muted-foreground">/{g.materias_total}</span></p><p className="text-muted-foreground">materias con docente</p></div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )
      })}

      {creando && <CrearClase onClose={() => setCreando(false)} onCreated={(id) => { reload(); navigate(`/clases/${id}`) }} existentes={grupos ?? []} />}
    </div>
  )
}

function CrearClase({ onClose, onCreated, existentes }: { onClose: () => void; onCreated: (id: number) => void; existentes: Grupo[] }) {
  const [grado, setGrado] = useState('1')
  const libres = LETRAS.filter((l) => !existentes.some((g) => g.grado === Number(grado) && g.letra === l))
  const [letra, setLetra] = useState(libres[0] ?? 'A')
  const [aula, setAula] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    try {
      const g = await api<Grupo>('POST', '/grupos', { grado: Number(grado), letra, aula })
      toast.success(`Clase ${g.grado}°${g.letra} creada`)
      onCreated(g.id)
    } catch (err) { toast.error((err as Error).message) }
    setGuardando(false)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={crear} className="space-y-8">
          <DialogHeader>
            <DialogTitle>Crear clase</DialogTitle>
            <DialogDescription>Después podrás pegar la lista de alumnos o elegirlos de la matrícula.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Grado</Label>
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3'].map((g) => (
                <button type="button" key={g} onClick={() => { setGrado(g); setLetra(LETRAS.find((l) => !existentes.some((x) => x.grado === Number(g) && x.letra === l)) ?? 'A') }}
                  className={cn('rounded-2xl border py-4 text-xl font-semibold transition-colors', grado === g ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                  {g}°
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            <Label>Grupo</Label>
            <div className="grid grid-cols-7 gap-1.5">
              {LETRAS.slice(0, 14).map((l) => {
                const usada = !libres.includes(l)
                return (
                  <button type="button" key={l} disabled={usada} onClick={() => setLetra(l)}
                    className={cn('rounded-xl border py-2 text-sm font-medium transition-colors disabled:opacity-25',
                      letra === l ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                    {l}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="aula">Aula <span className="font-normal text-muted-foreground">(opcional)</span></Label>
            <Input id="aula" value={aula} onChange={(e) => setAula(e.target.value)} placeholder={`Aula ${grado}${letra}`} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={guardando || !libres.includes(letra)}>Crear {grado}°{letra}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ═══ Detalle de una clase ═════════════════════════════════════════
export function ClaseDetalle({ id }: { id: number }) {
  const { data: g, reload, error } = useData(() => get<GrupoDetalle>(`/grupos/${id}`), [id])
  const { data: docentes } = useData(() => get<Personal[]>('/personal?rol=docente'))
  const [importando, setImportando] = useState(false)
  const [agregando, setAgregando] = useState(false)
  const [quitando, setQuitando] = useState<Alumno | null>(null)
  const [borrandoGrupo, setBorrandoGrupo] = useState(false)
  const [agregandoMaterias, setAgregandoMaterias] = useState(false)
  const [editandoHorario, setEditandoHorario] = useState<MateriaGrupo | null>(null)
  const [quitandoMateria, setQuitandoMateria] = useState<MateriaGrupo | null>(null)

  if (error) return <Panel><Empty icon={<School className="size-5" />} title="No se encontró la clase" /></Panel>
  if (!g) return null

  async function quitar() {
    if (!quitando || !g) return
    await api('DELETE', `/grupos/${g.id}/alumnos/${quitando.id}`)
    toast.success('Alumno quitado del grupo')
    setQuitando(null)
    reload()
  }

  async function borrarGrupo() {
    try {
      await api('DELETE', `/grupos/${id}`)
      toast.success('Clase eliminada')
      navigate('/clases')
    } catch (e) { toast.error((e as Error).message) }
  }

  async function asignar(materiaId: number, personalId: string) {
    try {
      await api('PUT', `/grupos/${id}/materias/${materiaId}`, { personal_id: personalId === 'ninguno' ? null : Number(personalId) })
      reload()
    } catch (e) { toast.error((e as Error).message) }
  }

  async function quitarMateria() {
    if (!quitandoMateria) return
    try {
      await api('DELETE', `/grupos/${id}/materias/${quitandoMateria.materia_id}`)
      toast.success(`${quitandoMateria.nombre} quitada de la clase`)
      reload()
    } catch (e) { toast.error((e as Error).message) }
    setQuitandoMateria(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${g.grado}°${g.letra}`}
        meta={`Generación ${g.generacion}${g.aula ? ` · ${g.aula}` : ''}`}
        actions={<Button variant="ghost" className="text-muted-foreground" onClick={() => setBorrandoGrupo(true)}>Eliminar clase</Button>}
      />

      <Tabs defaultValue="materias" className="gap-4">
        <TabsList className="glass h-10 rounded-full p-1">
          <TabsTrigger value="materias" className="rounded-full px-4">Materias <span className="ml-1.5 text-muted-foreground tabular-nums">{g.materias.length}</span></TabsTrigger>
          <TabsTrigger value="alumnos" className="rounded-full px-4">Alumnos <span className="ml-1.5 text-muted-foreground tabular-nums">{g.alumnos.length}</span></TabsTrigger>
        </TabsList>

        <TabsContent value="materias">
          <Panel>
            <div className="flex flex-wrap justify-end gap-2 p-4 pb-1">
              <Button onClick={() => setAgregandoMaterias(true)} disabled={!g.materias_disponibles.length}><Plus /> Agregar materias</Button>
            </div>
            {g.materias.length === 0 ? (
              <Empty icon={<BookOpen className="size-5" />} title="Sin materias">
                Agrega las asignaturas del plan de estudios que lleva esta clase.
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-6">Materia</TableHead>
                    <TableHead>Docente</TableHead>
                    <TableHead>Horario</TableHead>
                    <TableHead className="w-12 pr-6" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.materias.map((m) => (
                    <TableRow key={m.materia_id} className="group">
                      <TableCell className="py-3 pl-6">
                        <p className="font-medium">{m.nombre}</p>
                        <p className="text-xs text-muted-foreground">{m.campo_formativo}</p>
                      </TableCell>
                      <TableCell>
                        <Select value={m.personal_id ? String(m.personal_id) : 'ninguno'} onValueChange={(v) => asignar(m.materia_id, v)}>
                          <SelectTrigger className={cn('w-64 bg-white/70', !m.personal_id && 'text-muted-foreground')}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ninguno">Sin docente</SelectItem>
                            {docentes?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{nombreCompleto(d)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <button onClick={() => setEditandoHorario(m)} className="flex flex-wrap items-center gap-1.5 rounded-lg py-1 text-left hover:opacity-70">
                          {m.horario.length ? m.horario.map((h, i) => (
                            <Badge key={i} variant="secondary" className="tabular-nums">{DIAS[h.dia]} {h.inicio}–{h.fin}</Badge>
                          )) : <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="size-3.5" /> Definir horario</span>}
                        </button>
                      </TableCell>
                      <TableCell className="pr-6">
                        <Button variant="ghost" size="icon-sm" className="opacity-0 group-hover:opacity-100" aria-label="Quitar materia" onClick={() => setQuitandoMateria(m)}><X /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {!docentes?.length && <p className="px-6 py-3 text-xs text-muted-foreground">No hay personal con rol Docente.</p>}
          </Panel>
        </TabsContent>

        <TabsContent value="alumnos">
          <Panel>
            <div className="flex flex-wrap justify-end gap-2 p-4 pb-1">
              <Button variant="outline" className="bg-white/70" onClick={() => setAgregando(true)}><UserPlus /> Agregar de la matrícula</Button>
              <Button onClick={() => setImportando(true)}><FileUp /> Importar lista</Button>
            </div>
            {g.alumnos.length === 0 ? (
              <Empty icon={<FileUp className="size-5" />} title="El grupo está vacío">
                Pega la lista oficial (Apellido paterno, materno y nombre) y se inscriben todos con su matrícula.
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-14 pl-6">#</TableHead>
                    <TableHead>Matrícula</TableHead>
                    <TableHead>Apellido paterno</TableHead>
                    <TableHead>Apellido materno</TableHead>
                    <TableHead>Nombre(s)</TableHead>
                    <TableHead className="w-12 pr-6" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.alumnos.map((a) => (
                    <TableRow key={a.id} className="group cursor-pointer" onClick={() => navigate(`/alumnos/${a.id}`)}>
                      <TableCell className="py-3.5 pl-6 text-muted-foreground tabular-nums">{a.numero_lista}</TableCell>
                      <TableCell className="font-mono text-[13px] text-muted-foreground tabular-nums">{a.matricula}</TableCell>
                      <TableCell className="font-medium">{a.apellido_paterno}</TableCell>
                      <TableCell>{a.apellido_materno}</TableCell>
                      <TableCell>{a.nombres}</TableCell>
                      <TableCell className="pr-6">
                        <Button variant="ghost" size="icon-sm" className="opacity-0 group-hover:opacity-100" aria-label="Quitar del grupo" onClick={(e) => { e.stopPropagation(); setQuitando(a) }}><X /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      {importando && <ImportarLista grupo={g} onClose={() => setImportando(false)} onDone={() => { setImportando(false); reload() }} />}
      {agregando && <AgregarDeMatricula grupo={g} onClose={() => setAgregando(false)} onDone={() => { setAgregando(false); reload() }} />}
      <ConfirmDelete open={!!quitando} onOpenChange={(o) => !o && setQuitando(null)}
        title="¿Quitar del grupo?" description={quitando ? `${nombreCompleto(quitando)} seguirá en la matrícula, solo sin grupo este ciclo.` : ''} onConfirm={quitar} />
      {agregandoMaterias && <AgregarMaterias grupo={g} onClose={() => setAgregandoMaterias(false)} onDone={() => { setAgregandoMaterias(false); reload() }} />}
      {editandoHorario && <EditarHorario materia={editandoHorario} onClose={() => setEditandoHorario(null)} onDone={() => { setEditandoHorario(null); reload() }} />}
      <ConfirmDelete open={!!quitandoMateria} onOpenChange={(o) => !o && setQuitandoMateria(null)}
        title={`¿Quitar ${quitandoMateria?.nombre ?? ''}?`} description="Se pierde su docente y su horario en esta clase." onConfirm={quitarMateria} />
      <ConfirmDelete open={borrandoGrupo} onOpenChange={setBorrandoGrupo}
        title={`¿Eliminar ${g.grado}°${g.letra}?`} description="Los alumnos siguen en la matrícula, pero se pierden las asignaciones de materias y horarios de este grupo." onConfirm={borrarGrupo} />
    </div>
  )
}

// ─── Importar lista ─────────────────────────────────────────────────
const ESTADO: Record<FilaImportacion['estado'], { label: string; tono: string }> = {
  nuevo: { label: 'Nuevo', tono: 'bg-emerald-500/10 text-emerald-700' },
  existente: { label: 'Ya en matrícula', tono: 'bg-sky-500/10 text-sky-700' },
  ya_inscrito: { label: 'Ya en el grupo', tono: 'bg-muted text-muted-foreground' },
  en_otro_grupo: { label: 'En otro grupo', tono: 'bg-amber-500/10 text-amber-700' },
  duplicada: { label: 'Repetido', tono: 'bg-muted text-muted-foreground' },
  invalida: { label: 'No se entiende', tono: 'bg-destructive/10 text-destructive' },
}

function ImportarLista({ grupo, onClose, onDone }: { grupo: GrupoDetalle; onClose: () => void; onDone: () => void }) {
  const [texto, setTexto] = useState('')
  const [preview, setPreview] = useState<FilaImportacion[] | null>(null)
  const [cargando, setCargando] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  async function revisar() {
    setCargando(true)
    try {
      const r = await api<{ filas: FilaImportacion[] }>('POST', `/grupos/${grupo.id}/importar`, { texto })
      setPreview(r.filas)
    } catch (e) { toast.error((e as Error).message) }
    setCargando(false)
  }

  async function confirmar() {
    setCargando(true)
    try {
      const r = await api<{ filas: FilaImportacion[] }>('POST', `/grupos/${grupo.id}/importar`, { texto, confirmar: true })
      const n = r.filas.filter((f) => f.estado === 'nuevo' || f.estado === 'existente').length
      toast.success(`${n} alumnos inscritos en ${grupo.grado}°${grupo.letra}`)
      onDone()
    } catch (e) { toast.error((e as Error).message) }
    setCargando(false)
  }

  const aInscribir = preview?.filter((f) => f.estado === 'nuevo' || f.estado === 'existente').length ?? 0

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar lista a {grupo.grado}°{grupo.letra}</DialogTitle>
          <DialogDescription>
            Pega una línea por alumno: <span className="font-mono text-xs">PATERNO MATERNO NOMBRE(S)</span>, o tres columnas copiadas de Excel.
            Los nuevos reciben matrícula de la generación {grupo.generacion}.
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <div className="space-y-3">
            <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={12} autoFocus
              className="font-mono text-sm" placeholder={'AGUILAR CASTAÑEDA DILAN JOSUE\nALQUICIRA FONSECA CHELSEA\nDE LA CRUZ LÓPEZ ANA SOFÍA'} />
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{texto.split('\n').filter((l) => l.trim()).length} líneas</span>
              <button type="button" className="flex items-center gap-1.5 hover:text-foreground" onClick={() => file.current?.click()}>
                <FileUp className="size-4" /> Subir archivo .csv o .txt
              </button>
              <input ref={file} type="file" accept=".csv,.txt,text/plain,text/csv" hidden
                onChange={async (e) => { const f = e.target.files?.[0]; if (f) setTexto(await f.text()) }} />
            </div>
          </div>
        ) : (
          <div className="max-h-[55vh] overflow-auto rounded-2xl border">
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Apellido paterno</TableHead>
                  <TableHead>Apellido materno</TableHead>
                  <TableHead>Nombre(s)</TableHead>
                  <TableHead className="pr-4">Resultado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.map((f, i) => (
                  <TableRow key={i}>
                    {f.estado === 'invalida' ? (
                      <TableCell colSpan={3} className="pl-4 font-mono text-xs">{f.linea}</TableCell>
                    ) : (<>
                      <TableCell className="pl-4 font-medium">{f.apellido_paterno}</TableCell>
                      <TableCell>{f.apellido_materno}</TableCell>
                      <TableCell>{f.nombres}</TableCell>
                    </>)}
                    <TableCell className="pr-4">
                      <span className={cn('rounded-full px-2.5 py-1 text-xs', ESTADO[f.estado].tono)}>
                        {ESTADO[f.estado].label}{f.otro_grupo ? ` (${f.otro_grupo})` : ''}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter className="sm:justify-between">
          {preview ? <Button variant="ghost" onClick={() => setPreview(null)}>Editar lista</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            {preview
              ? <Button onClick={confirmar} disabled={cargando || !aInscribir}>Inscribir {aInscribir} alumnos</Button>
              : <Button onClick={revisar} disabled={cargando || !texto.trim()}>Revisar</Button>}
          </div>
        </DialogFooter>
        {preview && preview.some((f) => f.estado === 'en_otro_grupo') && (
          <p className="text-xs text-muted-foreground">Los alumnos que ya están en otro grupo no se mueven. Hazlo desde “Agregar de la matrícula”.</p>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ─── Agregar desde la matrícula ─────────────────────────────────────
function AgregarDeMatricula({ grupo, onClose, onDone }: { grupo: GrupoDetalle; onClose: () => void; onDone: () => void }) {
  const [soloSinGrupo, setSoloSinGrupo] = useState(true)
  const [q, setQ] = useState('')
  const { data: alumnos } = useData(
    () => get<Alumno[]>(`/alumnos?generacion=${grupo.generacion}${soloSinGrupo ? '&sin_grupo=1' : ''}`), [soloSinGrupo])
  const [sel, setSel] = useState<number[]>([])

  const visibles = useMemo(() => (alumnos || []).filter((a) => a.grupo_id !== grupo.id &&
    `${a.matricula} ${nombreCompleto(a)}`.toLowerCase().includes(q.toLowerCase())), [alumnos, q, grupo.id])

  async function agregar() {
    try {
      await api('POST', `/grupos/${grupo.id}/alumnos`, { alumno_ids: sel })
      toast.success(`${sel.length} alumnos agregados`)
      onDone()
    } catch (e) { toast.error((e as Error).message) }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Agregar alumnos a {grupo.grado}°{grupo.letra}</DialogTitle>
          <DialogDescription>Alumnos de la generación {grupo.generacion}. Si ya están en otro grupo, se cambian a este.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={soloSinGrupo} onCheckedChange={(c) => setSoloSinGrupo(!!c)} /> Solo sin grupo
          </label>
        </div>
        <div className="max-h-[50vh] overflow-auto rounded-2xl border">
          {visibles.length === 0 ? (
            <Empty icon={<Search className="size-5" />} title="No hay alumnos disponibles">
              {soloSinGrupo ? 'Todos los de esta generación ya tienen grupo.' : undefined}
            </Empty>
          ) : visibles.map((a) => {
            const on = sel.includes(a.id)
            return (
              <label key={a.id} className={cn('flex cursor-pointer items-center gap-4 border-b px-4 py-3 last:border-0', on && 'bg-muted/60')}>
                <Checkbox checked={on} onCheckedChange={(c) => setSel(c ? [...sel, a.id] : sel.filter((x) => x !== a.id))} />
                <span className="font-mono text-xs text-muted-foreground">{a.matricula}</span>
                <span className="flex-1">{nombreCompleto(a)}</span>
                {a.grado && <Badge variant="outline">{a.grado}°{a.letra}</Badge>}
              </label>
            )
          })}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={agregar} disabled={!sel.length}>Agregar {sel.length || ''}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Agregar materias del plan de estudios ──────────────────────────
function AgregarMaterias({ grupo, onClose, onDone }: { grupo: GrupoDetalle; onClose: () => void; onDone: () => void }) {
  const [sel, setSel] = useState<number[]>([])
  const campos = [...new Set(grupo.materias_disponibles.map((m) => m.campo_formativo))]

  async function agregar() {
    try {
      await api('POST', `/grupos/${grupo.id}/materias`, { materia_ids: sel })
      toast.success(`${sel.length} materias agregadas`)
      onDone()
    } catch (e) { toast.error((e as Error).message) }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Materias de {grupo.grado}°{grupo.letra}</DialogTitle>
          <DialogDescription>Plan de Estudios 2022 · {grupo.grado}° de secundaria</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-4 overflow-auto">
          {campos.map((campo) => (
            <div key={campo} className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">{campo}</p>
              {grupo.materias_disponibles.filter((m) => m.campo_formativo === campo).map((m) => {
                const on = sel.includes(m.id)
                return (
                  <label key={m.id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors', on ? 'border-primary/30 bg-primary/5' : 'hover:bg-muted/50')}>
                    <Checkbox checked={on} onCheckedChange={(c) => setSel(c ? [...sel, m.id] : sel.filter((x) => x !== m.id))} />
                    {m.nombre}
                  </label>
                )
              })}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setSel(sel.length === grupo.materias_disponibles.length ? [] : grupo.materias_disponibles.map((m) => m.id))}>
            {sel.length === grupo.materias_disponibles.length ? 'Quitar todas' : 'Todas'}
          </Button>
          <Button onClick={agregar} disabled={!sel.length}>Agregar {sel.length || ''}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Horario de una materia ─────────────────────────────────────────
interface Bloque { dia: number; inicio: string; fin: string }

function EditarHorario({ materia, onClose, onDone }: { materia: MateriaGrupo; onClose: () => void; onDone: () => void }) {
  const [bloques, setBloques] = useState<Bloque[]>(materia.horario.length ? materia.horario : [{ dia: 1, inicio: '07:00', fin: '07:50' }])
  const [guardando, setGuardando] = useState(false)
  const set = (i: number, k: keyof Bloque, v: string | number) => setBloques(bloques.map((b, j) => (j === i ? { ...b, [k]: v } : b)))

  async function guardar() {
    if (!materia.asignacion_id) return
    setGuardando(true)
    try {
      await api('PUT', `/asignaciones/${materia.asignacion_id}/horario`, { bloques })
      toast.success('Horario guardado')
      onDone()
    } catch (e) { toast.error((e as Error).message) }
    setGuardando(false)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Horario · {materia.nombre}</DialogTitle>
          <DialogDescription>{materia.docente ?? 'Sin docente asignado'}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {bloques.map((b, i) => (
            <div key={i} className="flex items-center gap-2">
              <Select value={String(b.dia)} onValueChange={(v) => set(i, 'dia', Number(v))}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'].map((d, j) => <SelectItem key={d} value={String(j + 1)}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input type="time" value={b.inicio} onChange={(e) => set(i, 'inicio', e.target.value)} className="w-28 tabular-nums" aria-label="Inicio" />
              <span className="text-muted-foreground">–</span>
              <Input type="time" value={b.fin} onChange={(e) => set(i, 'fin', e.target.value)} className="w-28 tabular-nums" aria-label="Fin" />
              <Button variant="ghost" size="icon-sm" aria-label="Quitar bloque" onClick={() => setBloques(bloques.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="text-muted-foreground"
            onClick={() => { const u = bloques[bloques.length - 1]; setBloques([...bloques, u ? { ...u, dia: Math.min(u.dia + 1, 5) } : { dia: 1, inicio: '07:00', fin: '07:50' }]) }}>
            <Plus /> Agregar día
          </Button>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

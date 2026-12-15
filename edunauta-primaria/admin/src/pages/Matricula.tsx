import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { GraduationCap, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDelete, Empty, NombreFields, PageHeader, Panel, nombreVacio, useData } from '@/components/app/shared'
import { navigate } from '@/lib/router'
import { api, get, nombreCompleto, type Alumno, type Grupo, type Nombre, type Resumen } from '@/lib/api'

const ESTATUS: Record<Alumno['estatus'], string> = { activo: 'Activo', baja: 'Baja', egresado: 'Egresado' }

export default function Matricula() {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [filtro, setFiltro] = useState<string>('todos')
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(t) }, [q])

  const query = useMemo(() => {
    const p = new URLSearchParams({ q: debounced })
    if (filtro === 'sin_grupo') p.set('sin_grupo', '1')
    else if (filtro !== 'todos') p.set('generacion', filtro)
    return p.toString()
  }, [debounced, filtro])

  const { data: alumnos, reload } = useData(() => get<Alumno[]>(`/alumnos?${query}`), [query])
  const { data: resumen } = useData(() => get<Resumen>('/resumen'))
  const { data: grupos } = useData(() => get<Grupo[]>('/grupos'))
  const [editando, setEditando] = useState<Alumno | 'nuevo' | null>(null)
  const [borrando, setBorrando] = useState<Alumno | null>(null)

  const anio = resumen?.ciclo.anio_inicio
  const generaciones = anio ? [anio, anio - 1, anio - 2] : []

  async function borrar() {
    if (!borrando) return
    try {
      await api('DELETE', `/alumnos/${borrando.id}`)
      toast.success('Alumno eliminado')
      reload()
    } catch (e) { toast.error((e as Error).message) }
    setBorrando(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matrícula"
        actions={<Button onClick={() => setEditando('nuevo')}><Plus /> Inscribir alumno</Button>}
      />

      <Panel>
        <div className="flex flex-col gap-3 p-4 pb-1 sm:flex-row">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar por nombre o matrícula" value={q} onChange={(e) => setQ(e.target.value)} className="bg-white/70 pl-10" />
          </div>
          <Select value={filtro} onValueChange={setFiltro}>
            <SelectTrigger className="bg-white/70 sm:w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas las generaciones</SelectItem>
              {generaciones.map((g, i) => (
                <SelectItem key={g} value={String(g)}>Generación {g} · {i + 1}°</SelectItem>
              ))}
              <SelectItem value="sin_grupo">Sin grupo este ciclo</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {alumnos && alumnos.length === 0 ? (
          <Empty icon={<GraduationCap className="size-5" />} title={debounced || filtro !== 'todos' ? 'Sin resultados' : 'Aún no hay alumnos'}>
            {!debounced && filtro === 'todos' && 'Inscribe alumnos uno por uno o importa la lista completa desde Clases.'}
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Matrícula</TableHead>
                <TableHead>Apellido paterno</TableHead>
                <TableHead>Apellido materno</TableHead>
                <TableHead>Nombre(s)</TableHead>
                <TableHead>Grupo</TableHead>
                <TableHead className="pr-6">Estatus</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alumnos?.map((a) => (
                <TableRow key={a.id} className="cursor-pointer" onClick={() => navigate(`/alumnos/${a.id}`)}>
                  <TableCell className="py-3 pl-6 font-mono text-[13px] text-muted-foreground tabular-nums">{a.matricula}</TableCell>
                  <TableCell className="font-medium">{a.apellido_paterno}</TableCell>
                  <TableCell>{a.apellido_materno}</TableCell>
                  <TableCell>{a.nombres}</TableCell>
                  <TableCell>{a.grado ? <Badge variant="secondary">{a.grado}°{a.letra}</Badge> : <span className="text-sm text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="pr-6">
                    <span className={a.estatus === 'activo' ? 'text-sm' : 'text-sm text-muted-foreground'}>{ESTATUS[a.estatus]}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {alumnos && alumnos.length > 0 && (
          <p className="px-6 py-3 text-xs text-muted-foreground">{alumnos.length} alumnos</p>
        )}
      </Panel>

      {editando && (
        <AlumnoDialog
          alumno={editando === 'nuevo' ? null : editando}
          grupos={grupos ?? []}
          generaciones={generaciones}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); reload() }}
          onDelete={(a) => { setEditando(null); setBorrando(a) }}
        />
      )}
      <ConfirmDelete
        open={!!borrando}
        onOpenChange={(o) => !o && setBorrando(null)}
        title="¿Eliminar al alumno?"
        description={borrando ? `Se borrará a ${nombreCompleto(borrando)} (${borrando.matricula}) con todo su historial. Si solo dejó la escuela, mejor cambia su estatus a Baja.` : ''}
        onConfirm={borrar}
      />
    </div>
  )
}

interface Historial { ciclo: string; grado: number; letra: string }

function AlumnoDialog({ alumno, grupos, generaciones, onClose, onSaved, onDelete }: {
  alumno: Alumno | null; grupos: Grupo[]; generaciones: number[]
  onClose: () => void; onSaved: () => void; onDelete: (a: Alumno) => void
}) {
  const [nombre, setNombre] = useState<Nombre>(alumno ?? nombreVacio)
  const [grupoId, setGrupoId] = useState<string>('ninguno')
  const [generacion, setGeneracion] = useState<string>(String(generaciones[0] ?? ''))
  const [estatus, setEstatus] = useState<Alumno['estatus']>(alumno?.estatus ?? 'activo')
  const [historial, setHistorial] = useState<Historial[]>([])
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (alumno) get<{ historial: Historial[] }>(`/alumnos/${alumno.id}`).then((d) => setHistorial(d.historial))
  }, [alumno])

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    try {
      if (alumno) {
        await api('PUT', `/alumnos/${alumno.id}`, { ...nombre, estatus })
        toast.success('Cambios guardados')
      } else {
        const body = grupoId !== 'ninguno' ? { ...nombre, grupo_id: Number(grupoId) } : { ...nombre, generacion: Number(generacion) }
        const nuevo = await api<Alumno>('POST', '/alumnos', body)
        toast.success(`Inscrito con matrícula ${nuevo.matricula}`)
      }
      onSaved()
    } catch (err) { toast.error((err as Error).message) }
    setGuardando(false)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={guardar} className="space-y-8">
          <DialogHeader>
            <DialogTitle>{alumno ? nombreCompleto(alumno) : 'Inscribir alumno'}</DialogTitle>
            <DialogDescription>
              {alumno ? <>Matrícula <span className="font-mono">{alumno.matricula}</span> · Generación {alumno.generacion}</>
                : 'La matrícula se asigna sola según la generación.'}
            </DialogDescription>
          </DialogHeader>

          <NombreFields value={nombre} onChange={setNombre} autoFocus={!alumno} />

          {alumno ? (
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Estatus</Label>
                <Select value={estatus} onValueChange={(v) => setEstatus(v as Alumno['estatus'])}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(ESTATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Trayectoria</Label>
                <div className="flex flex-wrap gap-1.5 pt-1.5">
                  {historial.length ? historial.map((h) => (
                    <Badge key={h.ciclo} variant="outline">{h.ciclo}: {h.grado}°{h.letra}</Badge>
                  )) : <span className="text-sm text-muted-foreground">Sin grupos aún</span>}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Grupo</Label>
                <Select value={grupoId} onValueChange={setGrupoId}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ninguno">Sin grupo por ahora</SelectItem>
                    {grupos.map((g) => <SelectItem key={g.id} value={String(g.id)}>{g.grado}°{g.letra}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {grupoId === 'ninguno' && (
                <div className="grid gap-2">
                  <Label>Generación</Label>
                  <Select value={generacion} onValueChange={setGeneracion}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {generaciones.map((g, i) => <SelectItem key={g} value={String(g)}>{g} · cursa {i + 1}°</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="sm:justify-between">
            {alumno ? <Button type="button" variant="destructive" onClick={() => onDelete(alumno)}>Eliminar</Button> : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={guardando}>{alumno ? 'Guardar' : 'Inscribir'}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

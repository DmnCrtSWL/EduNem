import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { BookOpen, MoreHorizontal, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDelete, Empty, PageHeader, Panel, useData } from '@/components/app/shared'
import { api, get } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Campo { id: number; clave: string; nombre: string }
interface Materia {
  id: number
  clave: string
  nombre: string
  grado: number
  campo_formativo_id: number
  campo_formativo: string
  campo_clave: string
  clases: number
}

// Un tono de azul por campo formativo.
const TONO: Record<string, string> = {
  lenguajes: 'bg-sky-500/10 text-sky-700',
  saberes: 'bg-blue-500/10 text-blue-700',
  etica: 'bg-indigo-500/10 text-indigo-700',
  humano: 'bg-cyan-500/10 text-cyan-700',
}

export default function Asignaturas() {
  const { data: materias, reload } = useData(() => get<Materia[]>('/materias'))
  const { data: campos } = useData(() => get<Campo[]>('/campos-formativos'))
  const [grado, setGrado] = useState<number | null>(null)
  const [q, setQ] = useState('')
  const [editando, setEditando] = useState<Materia | 'nueva' | null>(null)
  const [borrando, setBorrando] = useState<Materia | null>(null)

  const filtradas = useMemo(() => (materias || []).filter((m) =>
    (!grado || m.grado === grado) && `${m.nombre} ${m.clave}`.toLowerCase().includes(q.toLowerCase())), [materias, grado, q])

  async function borrar() {
    if (!borrando) return
    try {
      await api('DELETE', `/materias/${borrando.id}`)
      toast.success(`${borrando.nombre} ${borrando.grado}° eliminada`)
      reload()
    } catch (e) { toast.error((e as Error).message) }
    setBorrando(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asignaturas"
        meta="Plan de Estudios 2022"
        actions={<Button onClick={() => setEditando('nueva')}><Plus /> Agregar asignatura</Button>}
      />

      <Panel>
        <div className="flex flex-col gap-3 p-4 pb-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 rounded-full bg-white/60 p-1">
            {[null, 1, 2, 3].map((g) => (
              <button key={g ?? 0} onClick={() => setGrado(g)}
                className={cn('rounded-full px-4 py-1.5 text-sm transition-colors',
                  grado === g ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground/70 hover:text-foreground')}>
                {g ? `${g}°` : 'Todas'}
                <span className={cn('ml-1.5 text-xs tabular-nums', grado === g ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                  {(materias || []).filter((m) => !g || m.grado === g).length}
                </span>
              </button>
            ))}
          </div>
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} className="bg-white/70 pl-10" />
          </div>
        </div>

        {materias && filtradas.length === 0 ? (
          <Empty icon={<BookOpen className="size-5" />} title="Sin asignaturas" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-28 pl-6">Clave</TableHead>
                <TableHead>Asignatura</TableHead>
                <TableHead className="w-20">Grado</TableHead>
                <TableHead>Campo formativo</TableHead>
                <TableHead className="w-24 text-right">Clases</TableHead>
                <TableHead className="w-12 pr-6" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtradas.map((m) => (
                <TableRow key={m.id} className="cursor-pointer" onClick={() => setEditando(m)}>
                  <TableCell className="py-3 pl-6 font-mono text-[13px] text-muted-foreground">{m.clave}</TableCell>
                  <TableCell className="font-medium">{m.nombre}</TableCell>
                  <TableCell className="tabular-nums">{m.grado}°</TableCell>
                  <TableCell>
                    <span className={cn('rounded-full px-2.5 py-1 text-xs', TONO[m.campo_clave] ?? 'bg-muted text-muted-foreground')}>{m.campo_formativo}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{m.clases || '—'}</TableCell>
                  <TableCell className="pr-6" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Acciones"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditando(m)}>Editar</DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" disabled={m.clases > 0} onClick={() => setBorrando(m)}>
                          {m.clases > 0 ? 'En uso por clases' : 'Eliminar'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {editando && campos && (
        <AsignaturaDialog
          materia={editando === 'nueva' ? null : editando}
          campos={campos}
          gradoInicial={grado ?? 1}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); reload() }}
        />
      )}
      <ConfirmDelete
        open={!!borrando}
        onOpenChange={(o) => !o && setBorrando(null)}
        title={`¿Eliminar ${borrando?.nombre ?? ''} ${borrando?.grado ?? ''}°?`}
        description="Dejará de estar disponible para agregarse a las clases."
        onConfirm={borrar}
      />
    </div>
  )
}

function AsignaturaDialog({ materia, campos, gradoInicial, onClose, onSaved }: {
  materia: Materia | null; campos: Campo[]; gradoInicial: number; onClose: () => void; onSaved: () => void
}) {
  const [nombre, setNombre] = useState(materia?.nombre ?? '')
  const [clave, setClave] = useState(materia?.clave ?? '')
  const [grado, setGrado] = useState(String(materia?.grado ?? gradoInicial))
  const [campo, setCampo] = useState(String(materia?.campo_formativo_id ?? campos[0]?.id ?? ''))
  const [guardando, setGuardando] = useState(false)
  const gradoBloqueado = !!materia && materia.clases > 0

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    try {
      const body = { nombre, clave, grado: Number(grado), campo_formativo_id: Number(campo) }
      if (materia) await api('PUT', `/materias/${materia.id}`, body)
      else await api('POST', '/materias', body)
      toast.success(materia ? 'Cambios guardados' : 'Asignatura agregada')
      onSaved()
    } catch (err) { toast.error((err as Error).message) }
    setGuardando(false)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={guardar} className="space-y-6">
          <DialogHeader>
            <DialogTitle>{materia ? 'Editar asignatura' : 'Agregar asignatura'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="nombre">Nombre</Label>
            <Input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus required />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Grado</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {['1', '2', '3'].map((g) => (
                  <button type="button" key={g} disabled={gradoBloqueado} onClick={() => setGrado(g)}
                    className={cn('rounded-xl border py-2 text-sm font-semibold transition-colors disabled:opacity-40',
                      grado === g ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                    {g}°
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="clave">Clave</Label>
              <Input id="clave" value={clave} onChange={(e) => setClave(e.target.value.toUpperCase())} placeholder="Automática" className="font-mono" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Campo formativo</Label>
            <Select value={campo} onValueChange={setCampo}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {campos.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {gradoBloqueado && <p className="text-xs text-muted-foreground">El grado no se puede cambiar porque {materia!.clases} clase(s) la llevan.</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{materia ? 'Guardar' : 'Agregar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

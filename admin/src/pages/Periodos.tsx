import { useState } from 'react'
import { toast } from 'sonner'
import { CalendarRange, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDelete, Empty, PageHeader, Panel, useData } from '@/components/app/shared'
import { api, get } from '@/lib/api'

interface Periodo { id: number; nombre: string; inicio: string; fin: string }
interface Respuesta { ciclo: { nombre: string }; periodos: Periodo[] }

const fecha = (f: string) =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })

// Periodos de evaluación del ciclo activo. Los docentes ven la calificación
// de cada alumno por periodo en la app; sin periodos, se calcula todo el ciclo.
export default function Periodos() {
  const { data, reload } = useData(() => get<Respuesta>('/periodos'))
  const [editando, setEditando] = useState<Periodo | 'nuevo' | null>(null)
  const [borrando, setBorrando] = useState<Periodo | null>(null)
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Periodos de evaluación"
        meta={data ? `Ciclo ${data.ciclo.nombre}` : undefined}
        actions={<Button onClick={() => setEditando('nuevo')}><Plus /> Nuevo periodo</Button>}
      />
      <p className="max-w-2xl text-sm text-muted-foreground">
        Dirección define aquí los trimestres (o los cortes que marque la SEP). Los docentes evalúan cada periodo con
        sus tareas, trabajos, exámenes y participaciones. Si no hay periodos, la evaluación abarca todo el ciclo.
      </p>
      <Panel>
        {data && data.periodos.length === 0 ? (
          <Empty icon={<CalendarRange />} title="Sin periodos">Agrega el primer periodo del ciclo.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periodo</TableHead>
                <TableHead>Inicio</TableHead>
                <TableHead>Fin</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.periodos.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    {p.nombre}
                    {p.inicio <= hoy && hoy <= p.fin && (
                      <span className="ml-2 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-700">En curso</span>
                    )}
                  </TableCell>
                  <TableCell>{fecha(p.inicio)}</TableCell>
                  <TableCell>{fecha(p.fin)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => setEditando(p)} aria-label="Editar"><Pencil /></Button>
                    <Button variant="ghost" size="icon" onClick={() => setBorrando(p)} aria-label="Borrar"><Trash2 /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      {editando && (
        <FormPeriodo
          periodo={editando === 'nuevo' ? null : editando}
          sugerido={data?.periodos.length ? `Trimestre ${data.periodos.length + 1}` : 'Trimestre 1'}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); reload() }}
        />
      )}
      <ConfirmDelete
        open={!!borrando}
        onOpenChange={(o) => !o && setBorrando(null)}
        title={`¿Borrar ${borrando?.nombre}?`}
        description="Las calificaciones registradas no se pierden; solo deja de existir este corte."
        onConfirm={async () => {
          try {
            await api('DELETE', `/periodos/${borrando!.id}`)
            toast.success('Periodo borrado')
            reload()
          } catch (e) { toast.error((e as Error).message) }
          setBorrando(null)
        }}
      />
    </div>
  )
}

function FormPeriodo({ periodo, sugerido, onClose, onSaved }: {
  periodo: Periodo | null; sugerido: string; onClose: () => void; onSaved: () => void
}) {
  const [f, setF] = useState({ nombre: periodo?.nombre ?? sugerido, inicio: periodo?.inicio ?? '', fin: periodo?.fin ?? '' })
  const [guardando, setGuardando] = useState(false)
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await api(periodo ? 'PUT' : 'POST', periodo ? `/periodos/${periodo.id}` : '/periodos', f)
      toast.success('Periodo guardado')
      onSaved()
    } catch (err) { toast.error((err as Error).message) } finally { setGuardando(false) }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader><DialogTitle>{periodo ? 'Editar periodo' : 'Nuevo periodo'}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="nombre">Nombre</Label>
            <Input id="nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="inicio">Inicio</Label>
              <Input id="inicio" type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fin">Fin</Label>
              <Input id="fin" type="date" value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

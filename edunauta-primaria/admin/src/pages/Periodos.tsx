import { useState } from 'react'
import { toast } from 'sonner'
import { CalendarRange, ClipboardCheck, Pencil, Plus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDelete, Empty, PageHeader, Panel, useData } from '@/components/app/shared'
import { api, get } from '@/lib/api'

interface Periodo { id: number; nombre: string; inicio: string; fin: string; entrega: string }
interface Respuesta { ciclo: { nombre: string }; periodos: Periodo[]; calendario_sep: boolean }

const fecha = (f: string) =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

// Periodos de evaluación del ciclo activo, con las fechas oficiales de la SEP
// (no se modifican). Dirección solo fija su fecha de entrega: cuándo pide a
// los docentes las calificaciones cerradas y firmadas, antes del registro oficial.
export default function Periodos() {
  const { data, reload } = useData(() => get<Respuesta>('/periodos'))
  const [editando, setEditando] = useState<Periodo | null>(null)
  const [cierres, setCierres] = useState<Periodo | null>(null)
  const [cargando, setCargando] = useState(false)
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

  const cargarSep = async () => {
    setCargando(true)
    try {
      await api('POST', '/periodos/sep')
      toast.success('Calendario SEP cargado')
      reload()
    } catch (e) { toast.error((e as Error).message) } finally { setCargando(false) }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Periodos de evaluación" meta={data ? `Ciclo ${data.ciclo.nombre}` : undefined} />
      <p className="max-w-2xl text-sm text-muted-foreground">
        Las fechas oficiales son las del calendario escolar de la SEP y no se modifican. Dirección puede fijar una
        <strong> fecha de entrega</strong> anterior al registro oficial, para recibir las calificaciones de los docentes
        y revisarlas antes. Los docentes ven el aviso y la fecha límite con base en la entrega.
      </p>
      <Panel>
        {data && data.periodos.length === 0 ? (
          <Empty icon={<CalendarRange />} title="Sin periodos">
            {data.calendario_sep ? (
              <div className="space-y-3">
                <p>Carga los tres trimestres del calendario oficial de la SEP {data.ciclo.nombre}.</p>
                <Button onClick={cargarSep} disabled={cargando}><Plus /> Cargar calendario SEP</Button>
              </div>
            ) : `Aún no está disponible el calendario SEP del ciclo ${data.ciclo.nombre}.`}
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periodo</TableHead>
                <TableHead>Inicio</TableHead>
                <TableHead>Registro oficial SEP</TableHead>
                <TableHead>Entrega a Dirección</TableHead>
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
                  <TableCell className="text-muted-foreground">{fecha(p.fin)}</TableCell>
                  <TableCell className={p.entrega !== p.fin ? 'font-medium' : 'text-muted-foreground'}>
                    {p.entrega === p.fin ? 'Misma fecha' : fecha(p.entrega)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="outline" size="sm" className="mr-2" onClick={() => setCierres(p)}><ClipboardCheck /> Cierres</Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditando(p)}><Pencil /> Entrega</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      {editando && (
        <FormEntrega periodo={editando} onClose={() => setEditando(null)} onSaved={() => { setEditando(null); reload() }} />
      )}
      {cierres && <Cierres periodo={cierres} onClose={() => setCierres(null)} />}
    </div>
  )
}

function FormEntrega({ periodo, onClose, onSaved }: { periodo: Periodo; onClose: () => void; onSaved: () => void }) {
  const [entrega, setEntrega] = useState(periodo.entrega)
  const [guardando, setGuardando] = useState(false)
  const guardar = async (valor: string) => {
    setGuardando(true)
    try {
      await api('PUT', `/periodos/${periodo.id}/entrega`, { entrega: valor })
      toast.success('Fecha de entrega guardada')
      onSaved()
    } catch (err) { toast.error((err as Error).message) } finally { setGuardando(false) }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={(e) => { e.preventDefault(); guardar(entrega) }} className="space-y-4">
          <DialogHeader><DialogTitle>Entrega a Dirección · {periodo.nombre}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Registro oficial SEP: <strong>{fecha(periodo.fin)}</strong> (no se modifica). Elige hasta qué día deben los
            docentes cerrar y firmar sus calificaciones para que Dirección las revise.
          </p>
          <div className="space-y-2">
            <Label htmlFor="entrega">Fecha de entrega</Label>
            <Input id="entrega" type="date" min={periodo.inicio} max={periodo.fin} value={entrega} onChange={(e) => setEntrega(e.target.value)} />
          </div>
          <DialogFooter>
            {periodo.entrega !== periodo.fin && (
              <Button type="button" variant="ghost" disabled={guardando} onClick={() => guardar(periodo.fin)}>Usar la fecha oficial</Button>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Rubro { criterio_id: number; promedio: number | null; ajustado?: boolean }
interface AlumnoCal { alumno_id: number; nombre: string; final: number | null; final_ajustado?: boolean; rubros: Rubro[] }
interface Clase {
  asignacion_id: number; grado: number; letra: string; materia: string; docente: string
  cerrado_en: string | null; cerrado_por: string | null
  calificaciones: { criterios: { id: number; nombre: string; porcentaje: number }[]; alumnos: AlumnoCal[] } | null
}

const n1 = (v: number | null) => (v == null ? '—' : v.toFixed(1))

// Calificaciones que los docentes cerraron y firmaron en el periodo.
function Cierres({ periodo, onClose }: { periodo: Periodo; onClose: () => void }) {
  const { data, reload } = useData(() => get<{ clases: Clase[] }>(`/periodos/${periodo.id}/cierres`), [periodo.id])
  const [viendo, setViendo] = useState<Clase | null>(null)
  const [reabriendo, setReabriendo] = useState<Clase | null>(null)
  const cerradas = data?.clases.filter((c) => c.cerrado_en).length ?? 0
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {viendo ? `${viendo.grado}°${viendo.letra} · ${viendo.materia}` : `Cierres de ${periodo.nombre}`}
          </DialogTitle>
        </DialogHeader>
        {viendo?.calificaciones ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Firmado por {viendo.cerrado_por} el {new Date(viendo.cerrado_en!).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}.
              {' '}• = ajustado a mano por el docente.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Alumno</TableHead>
                  {viendo.calificaciones.criterios.map((cr) => (
                    <TableHead key={cr.id} className="text-center">{cr.nombre} <span className="text-xs">{cr.porcentaje}%</span></TableHead>
                  ))}
                  <TableHead className="text-center">Final</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {viendo.calificaciones.alumnos.map((a, i) => (
                  <TableRow key={a.alumno_id}>
                    <TableCell>{i + 1}. {a.nombre}</TableCell>
                    {a.rubros.map((r) => (
                      <TableCell key={r.criterio_id} className="text-center">{n1(r.promedio)}{r.ajustado ? '•' : ''}</TableCell>
                    ))}
                    <TableCell className="text-center font-semibold">{n1(a.final)}{a.final_ajustado ? '•' : ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button variant="ghost" onClick={() => setViendo(null)}>← Volver</Button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {data ? `${cerradas} de ${data.clases.length} clases cerradas y firmadas.` : 'Cargando…'} Reabrir permite al docente volver a editar; tendrá que cerrar de nuevo.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Clase</TableHead>
                  <TableHead>Docente</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.clases.map((c) => (
                  <TableRow key={c.asignacion_id}>
                    <TableCell className="font-medium">{c.grado}°{c.letra} · {c.materia}</TableCell>
                    <TableCell>{c.docente}</TableCell>
                    <TableCell>
                      {c.cerrado_en ? (
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-700">
                          Cerrado {new Date(c.cerrado_en).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700">Pendiente</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {c.cerrado_en && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => setViendo(c)}>Ver</Button>
                          <Button variant="ghost" size="sm" onClick={() => setReabriendo(c)}><RotateCcw /> Reabrir</Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
        <ConfirmDelete
          open={!!reabriendo}
          onOpenChange={(o) => !o && setReabriendo(null)}
          title={`¿Reabrir ${reabriendo?.grado}°${reabriendo?.letra} · ${reabriendo?.materia}?`}
          description="El docente podrá volver a modificar las calificaciones de este periodo y tendrá que cerrarlo y firmarlo otra vez. Se descarta la copia firmada actual."
          confirmLabel="Reabrir"
          onConfirm={async () => {
            try {
              await api('DELETE', `/periodos/${periodo.id}/cierres/${reabriendo!.asignacion_id}`)
              toast.success('Periodo reabierto para el docente')
              reload()
            } catch (e) { toast.error((e as Error).message) }
            setReabriendo(null)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

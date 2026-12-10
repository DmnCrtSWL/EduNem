import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { KeyRound, MoreHorizontal, Plus, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDelete, Empty, NombreFields, PageHeader, Panel, nombreVacio, useData } from '@/components/app/shared'
import { api, get, nombreCompleto, type Nombre, type Personal as P, type Rol } from '@/lib/api'
import { cn } from '@/lib/utils'

export default function Personal() {
  const { data: personal, reload } = useData(() => get<P[]>('/personal'))
  const { data: roles } = useData(() => get<Rol[]>('/roles'))
  const [q, setQ] = useState('')
  const [rol, setRol] = useState<string>('')
  const [editando, setEditando] = useState<P | 'nuevo' | null>(null)
  const [borrando, setBorrando] = useState<P | null>(null)

  const filtrado = useMemo(() => (personal || []).filter((p) =>
    `${nombreCompleto(p)} ${p.matricula} ${p.correo ?? ''}`.toLowerCase().includes(q.toLowerCase()) &&
    (!rol || p.roles.some((r) => r.clave === rol))), [personal, q, rol])

  const conteo = (clave: string) => (personal || []).filter((p) => p.roles.some((r) => r.clave === clave)).length

  async function borrar() {
    if (!borrando) return
    try {
      await api('DELETE', `/personal/${borrando.id}`)
      toast.success('Registro eliminado')
      reload()
    } catch (e) { toast.error((e as Error).message) }
    setBorrando(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal"
        actions={<Button onClick={() => setEditando('nuevo')}><Plus /> Registrar personal</Button>}
      />

      <div className="flex flex-wrap gap-2">
        <FiltroRol activo={!rol} onClick={() => setRol('')} label="Todos" n={personal?.length ?? 0} />
        {roles?.map((r) => (
          <FiltroRol key={r.id} activo={rol === r.clave} onClick={() => setRol(r.clave)} label={r.nombre} n={conteo(r.clave)} />
        ))}
      </div>

      <Panel>
        <div className="p-4 pb-1">
          <div className="relative max-w-sm">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar por nombre, matrícula o correo" value={q} onChange={(e) => setQ(e.target.value)} className="bg-white/70 pl-10" />
          </div>
        </div>
        {filtrado.length === 0 ? (
          <Empty icon={<Users className="size-5" />} title={personal?.length ? 'Sin resultados' : 'Aún no hay personal'}>
            {!personal?.length && 'Agrega a la dirección, docentes y demás personal del plantel.'}
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Matrícula</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead className="w-12 pr-6" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrado.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => setEditando(p)}>
                  <TableCell className="py-3 pl-6 font-mono text-[13px] text-muted-foreground tabular-nums">{p.matricula}</TableCell>
                  <TableCell className="font-medium">{nombreCompleto(p)}</TableCell>
                  <TableCell>
                    <p className="text-sm">{p.correo}</p>
                    {p.telefono && <p className="text-xs text-muted-foreground">{p.telefono}</p>}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {p.roles.length ? p.roles.map((r) => <Badge key={r.id} variant="secondary">{r.nombre}</Badge>)
                        : <span className="text-sm text-muted-foreground">Sin rol</span>}
                      {p.acceso_admin && <Badge variant="outline" className="gap-1"><KeyRound className="size-3" /> Admin</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="pr-6" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Acciones"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditando(p)}>Editar</DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onClick={() => setBorrando(p)}>Eliminar</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {editando && roles && (
        <PersonaDialog
          persona={editando === 'nuevo' ? null : editando}
          roles={roles}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); reload() }}
        />
      )}
      <ConfirmDelete
        open={!!borrando}
        onOpenChange={(o) => !o && setBorrando(null)}
        title="¿Eliminar a esta persona?"
        description={borrando ? `${nombreCompleto(borrando)} dejará de aparecer en el plantel y en las materias que tenga asignadas.` : ''}
        onConfirm={borrar}
      />
    </div>
  )
}

function FiltroRol({ activo, onClick, label, n }: { activo: boolean; onClick: () => void; label: string; n: number }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors',
        activo ? 'bg-primary text-primary-foreground shadow-sm' : 'glass text-foreground/80 hover:text-foreground',
      )}
    >
      {label}
      <span className={cn('text-xs tabular-nums', activo ? 'text-primary-foreground/70' : 'text-muted-foreground')}>{n}</span>
    </button>
  )
}

const ROLES_CON_ADMIN = ['direccion', 'subdireccion']

function PersonaDialog({ persona, roles, onClose, onSaved }: {
  persona: P | null; roles: Rol[]; onClose: () => void; onSaved: () => void
}) {
  const [nombre, setNombre] = useState<Nombre>(persona ?? nombreVacio)
  const [correo, setCorreo] = useState(persona?.correo ?? '')
  const [telefono, setTelefono] = useState(persona?.telefono ?? '')
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [sel, setSel] = useState<number[]>(persona?.roles.map((r) => r.id) ?? [])
  const [accesoAdmin, setAccesoAdmin] = useState(persona?.acceso_admin ?? false)
  const [guardando, setGuardando] = useState(false)

  const claves = roles.filter((r) => sel.includes(r.id)).map((r) => r.clave)
  const adminPorRol = claves.some((c) => ROLES_CON_ADMIN.includes(c))
  const entraApp = claves.includes('docente')
  const entraAdmin = adminPorRol || accesoAdmin
  const noCoinciden = confirmacion !== '' && password !== confirmacion

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirmacion) { toast.error('Las contraseñas no coinciden'); return }
    setGuardando(true)
    try {
      const body = {
        ...nombre, correo, telefono, roles: sel, acceso_admin: accesoAdmin,
        ...(password ? { password, password_confirmacion: confirmacion } : {}),
      }
      const p = persona
        ? await api<P>('PUT', `/personal/${persona.id}`, body)
        : await api<P>('POST', '/personal', body)
      toast.success(persona ? 'Cambios guardados' : `Registrado con matrícula ${p.matricula}`)
      onSaved()
    } catch (err) { toast.error((err as Error).message) }
    setGuardando(false)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={guardar} className="space-y-8">
          <DialogHeader>
            <DialogTitle>{persona ? nombreCompleto(persona) : 'Registrar personal'}</DialogTitle>
            <DialogDescription>
              {persona
                ? <>Matrícula de personal <span className="font-mono">{persona.matricula}</span></>
                : 'La matrícula de personal (PER-AAAA-NNNN) se asigna sola al guardar.'}
            </DialogDescription>
          </DialogHeader>

          <NombreFields value={nombre} onChange={setNombre} autoFocus={!persona} />

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="correo">Correo</Label>
              <Input id="correo" type="email" autoComplete="off" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tel">Teléfono</Label>
              <Input id="tel" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="55 1234 5678" />
            </div>
          </div>

          <div className="space-y-3">
            <Label>Roles</Label>
            <div className="grid grid-cols-2 gap-2">
              {roles.map((r) => {
                const on = sel.includes(r.id)
                return (
                  <label key={r.id} className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors',
                    on ? 'border-primary/30 bg-primary/5' : 'hover:bg-muted/50',
                  )}>
                    <Checkbox checked={on} onCheckedChange={(c) => setSel(c ? [...sel, r.id] : sel.filter((x) => x !== r.id))} />
                    {r.nombre}
                  </label>
                )
              })}
            </div>
          </div>

          <div className="space-y-5 rounded-2xl border p-5">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-medium"><KeyRound className="size-4" /> Acceso al sistema</p>
              <p className="text-xs text-muted-foreground">
                Entra con su correo o matrícula.{' '}
                {entraApp || entraAdmin
                  ? <>Tendrá acceso a: {[entraAdmin && 'admin', entraApp && 'app de docentes'].filter(Boolean).join(' y ')}.</>
                  : 'Con sus roles actuales no tiene acceso a nada todavía.'}
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="pw">{persona ? 'Nueva contraseña' : 'Contraseña'}</Label>
                <Input id="pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder={persona ? 'Déjala vacía para no cambiarla' : 'Mínimo 8 caracteres'} required={!persona} minLength={8} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="pw2">Confirmar contraseña</Label>
                <Input id="pw2" type="password" autoComplete="new-password" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)}
                  required={!persona || password !== ''} aria-invalid={noCoinciden} />
                {noCoinciden && <p className="text-xs text-destructive">No coincide</p>}
              </div>
            </div>
            {!adminPorRol && (
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <Checkbox checked={accesoAdmin} onCheckedChange={(c) => setAccesoAdmin(!!c)} />
                Permitir entrar al admin
              </label>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={guardando || noCoinciden}>{persona ? 'Guardar' : 'Registrar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

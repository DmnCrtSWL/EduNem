import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'
import type { Nombre } from '@/lib/api'

export function PageHeader({ title, meta, actions }: { title: string; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-baseline gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {meta && <span className="text-sm text-muted-foreground">{meta}</span>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('glass rounded-2xl', className)}>{children}</div>
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-white/70 text-muted-foreground shadow-sm">{icon}</div>
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}

export function NombreFields({ value, onChange, autoFocus }: {
  value: Nombre; onChange: (v: Nombre) => void; autoFocus?: boolean
}) {
  const set = (k: keyof Nombre) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value })
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="grid gap-2">
        <Label htmlFor="ap">Apellido paterno</Label>
        <Input id="ap" value={value.apellido_paterno} onChange={set('apellido_paterno')} autoFocus={autoFocus} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="am">Apellido materno</Label>
        <Input id="am" value={value.apellido_materno} onChange={set('apellido_materno')} />
      </div>
      <div className="grid gap-2 sm:col-span-2">
        <Label htmlFor="nom">Nombre(s)</Label>
        <Input id="nom" value={value.nombres} onChange={set('nombres')} required />
      </div>
    </div>
  )
}

export const nombreVacio: Nombre = { apellido_paterno: '', apellido_materno: '', nombres: '' }

export function ConfirmDelete({ open, onOpenChange, title, description, onConfirm, confirmLabel = 'Eliminar' }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; onConfirm: () => void; confirmLabel?: string
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// Carga datos y expone recargar().
export function useData<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps)
  const reload = useCallback(() => {
    load().then((d) => { setData(d); setError(null) }).catch((e) => setError(e.message))
  }, [load])
  useEffect(reload, [reload])
  return { data, error, reload }
}

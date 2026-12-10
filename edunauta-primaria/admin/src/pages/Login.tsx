import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, type Usuario } from '@/lib/api'

export default function Login({ onLogin }: { onLogin: (u: Usuario) => void }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setCargando(true)
    setError(null)
    try {
      onLogin(await api<Usuario>('POST', '/auth/login', { usuario, password }))
    } catch (err) {
      setError((err as Error).message)
      setPassword('')
    }
    setCargando(false)
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <form onSubmit={entrar} className="glass w-full max-w-sm space-y-8 rounded-3xl p-8 sm:p-10">
        <div className="space-y-6">
          <div className="grid size-11 place-items-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">E</div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">EduNem Admin</h1>
            <p className="text-sm text-muted-foreground">Control escolar del plantel</p>
          </div>
        </div>
        <div className="space-y-5">
          <div className="grid gap-2">
            <Label htmlFor="usuario">Correo o matrícula</Label>
            <Input id="usuario" autoComplete="username" autoFocus value={usuario} onChange={(e) => setUsuario(e.target.value)} className="h-11 border-foreground/10 bg-white/80" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Contraseña</Label>
            <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 border-foreground/10 bg-white/80" required />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <Button type="submit" size="lg" className="h-11 w-full" disabled={cargando}>
          {cargando ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </div>
  )
}

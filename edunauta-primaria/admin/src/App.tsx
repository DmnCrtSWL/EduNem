import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen, CalendarRange, ChevronsUpDown, GraduationCap, LayoutGrid, LogOut, School, Users } from 'lucide-react'
import Login from '@/pages/Login'
import Personal from '@/pages/Personal'
import Matricula from '@/pages/Matricula'
import Asignaturas from '@/pages/Asignaturas'
import Periodos from '@/pages/Periodos'
import AlumnoPerfil from '@/pages/AlumnoPerfil'
import { ClaseDetalle, Clases } from '@/pages/Clases'
import { PageHeader, Panel, useData } from '@/components/app/shared'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
  SidebarRail, SidebarTrigger,
} from '@/components/ui/sidebar'
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { api, get, type GrupoDetalle, type Resumen, type Usuario } from '@/lib/api'
import { navigate, useRoute } from '@/lib/router'

const SECCIONES = [
  {
    titulo: 'General',
    items: [{ path: '/', label: 'Inicio', icon: LayoutGrid }],
  },
  {
    titulo: 'Escuela',
    items: [
      { path: '/personal', label: 'Personal', icon: Users },
      { path: '/matricula', label: 'Matrícula', icon: GraduationCap },
      { path: '/clases', label: 'Clases', icon: School },
      { path: '/asignaturas', label: 'Asignaturas', icon: BookOpen },
      { path: '/periodos', label: 'Periodos', icon: CalendarRange },
    ],
  },
]
const TODAS = SECCIONES.flatMap((s) => s.items)

export default function App() {
  // undefined = comprobando sesión, null = sin sesión
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined)
  useEffect(() => {
    get<Usuario>('/auth/me').then(setUsuario).catch(() => setUsuario(null))
    const expirada = () => setUsuario(null)
    window.addEventListener('sesion-expirada', expirada)
    return () => window.removeEventListener('sesion-expirada', expirada)
  }, [])

  if (usuario === undefined) return null
  if (!usuario) return <Login onLogin={setUsuario} />
  return <Layout usuario={usuario} onLogout={async () => { await api('POST', '/auth/logout'); setUsuario(null) }} />
}

function Layout({ usuario, onLogout }: { usuario: Usuario; onLogout: () => void }) {
  const path = useRoute()
  const seccion = '/' + (path.split('/')[1] ?? '')
  const claseId = path.match(/^\/clases\/(\d+)/)?.[1]
  const alumnoId = path.match(/^\/alumnos\/(\d+)/)?.[1]
  const actual = TODAS.find((i) => i.path === (alumnoId ? '/matricula' : seccion)) ?? TODAS[0]

  let page: ReactNode
  if (claseId) page = <ClaseDetalle id={Number(claseId)} />
  else if (alumnoId) page = <AlumnoPerfil id={Number(alumnoId)} />
  else if (seccion === '/personal') page = <Personal />
  else if (seccion === '/matricula') page = <Matricula />
  else if (seccion === '/clases') page = <Clases />
  else if (seccion === '/asignaturas') page = <Asignaturas />
  else if (seccion === '/periodos') page = <Periodos />
  else page = <Inicio />

  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" onClick={() => navigate('/')}>
                <div className="grid aspect-square size-8 place-items-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">E</div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="font-semibold tracking-tight">EduNem</span>
                  <span className="text-xs text-muted-foreground">Administración</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          {SECCIONES.map((s) => (
            <SidebarGroup key={s.titulo}>
              <SidebarGroupLabel>{s.titulo}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {s.items.map(({ path: p, label, icon: Icon }) => (
                    <SidebarMenuItem key={p}>
                      <SidebarMenuButton isActive={seccion === p || (!!alumnoId && p === '/matricula')} tooltip={label} onClick={() => navigate(p)}>
                        <Icon /> <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton size="lg">
                    <div className="grid aspect-square size-8 place-items-center rounded-full bg-white text-xs font-semibold shadow-sm">
                      {iniciales(usuario.nombre)}
                    </div>
                    <div className="grid flex-1 text-left leading-tight">
                      <span className="truncate text-sm font-medium">{usuario.nombre}</span>
                      <span className="truncate text-xs text-muted-foreground">{usuario.matricula ?? usuario.usuario}</span>
                    </div>
                    <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-sm font-medium">{usuario.nombre}</p>
                    <p className="text-xs text-muted-foreground">{usuario.usuario}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onLogout}><LogOut /> Cerrar sesión</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="glass md:peer-data-[variant=inset]:shadow-none">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-foreground/5 px-4 sm:px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                {claseId || alumnoId ? <BreadcrumbLink className="cursor-pointer" onClick={() => navigate(actual.path)}>{actual.label}</BreadcrumbLink>
                  : <BreadcrumbPage>{actual.label}</BreadcrumbPage>}
              </BreadcrumbItem>
              {claseId && (<>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage><NombreClase id={Number(claseId)} /></BreadcrumbPage></BreadcrumbItem>
              </>)}
              {alumnoId && (<>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>Expediente del alumno</BreadcrumbPage></BreadcrumbItem>
              </>)}
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">{page}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}

function NombreClase({ id }: { id: number }) {
  const { data } = useData(() => get<GrupoDetalle>(`/grupos/${id}`), [id])
  return <>{data ? `${data.grado}°${data.letra}` : '…'}</>
}

const iniciales = (nombre: string) =>
  nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

function Inicio() {
  const { data: r } = useData(() => get<Resumen>('/resumen'))
  const tarjetas = [
    { label: 'Personal activo', valor: r?.personal, path: '/personal', icon: Users },
    { label: 'Alumnos activos', valor: r?.alumnos, path: '/matricula', icon: GraduationCap },
    { label: 'Clases este ciclo', valor: r?.grupos, path: '/clases', icon: School },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title="Inicio" meta={r && `Ciclo ${r.ciclo.nombre}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        {tarjetas.map(({ label, valor, path, icon: Icon }) => (
          <button key={path} onClick={() => navigate(path)} className="rounded-2xl border border-white/80 bg-white/60 p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:bg-white/90">
            <Icon className="size-5 text-muted-foreground" />
            <p className="mt-6 text-3xl font-semibold tracking-tight tabular-nums">{valor ?? '—'}</p>
            <p className="mt-1 text-sm text-muted-foreground">{label}</p>
          </button>
        ))}
      </div>
      {r && r.sin_grupo > 0 && (
        <Panel className="flex items-center justify-between gap-4 px-5 py-4">
          <p className="text-sm"><span className="font-medium">{r.sin_grupo} alumnos</span> no tienen grupo en este ciclo.</p>
          <button className="text-sm font-medium underline-offset-4 hover:underline" onClick={() => navigate('/matricula')}>Revisar</button>
        </Panel>
      )}
    </div>
  )
}

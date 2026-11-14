// El marco de la app: menú lateral en el ordenador y barra abajo en el móvil.
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { FileStack, LogOut, Settings2, UserRound, Zap } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSesion } from '../lib/sesion'

const MENU = [
  { a: '/', texto: 'Nuevo', icono: Zap, exacto: true },
  { a: '/presupuestos', texto: 'Presupuestos', icono: FileStack },
  { a: '/admin', texto: 'Administrar', icono: Settings2, admin: true },
  { a: '/cuenta', texto: 'Cuenta', icono: UserRound, soloMovil: true },
]

export function Marco() {
  const { usuario, salir } = useSesion()
  const { pathname } = useLocation()
  const menu = MENU.filter((m) => !m.admin || usuario?.rol === 'admin')
  const menuEscritorio = menu.filter((m) => !('soloMovil' in m && m.soloMovil))
  const activo = (m: (typeof MENU)[number]) => (m.exacto ? pathname === m.a : pathname.startsWith(m.a))

  return (
    <div className="plano min-h-full lg:pl-64">
      {/* --- ordenador: menú lateral --- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-gris-200/80 bg-white/90 backdrop-blur lg:flex">
        <div className="flex items-center gap-3 px-6 pb-6 pt-7">
          <img src="/logo.png" alt="CLIM ELÉCTRICOS" className="h-10 w-auto" />
        </div>
        <div className="px-6 pb-3"><span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gris-400">Cotizador</span></div>
        <nav className="flex flex-col gap-1 px-3">
          {menuEscritorio.map((m) => {
            const on = activo(m)
            return (
              <NavLink key={m.a} to={m.a} className={clsx('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition-colors', on ? 'text-azul-700' : 'text-gris-500 hover:bg-gris-50 hover:text-tinta')}>
                {on && <motion.span layoutId="menu-activo" className="absolute inset-0 rounded-xl bg-azul-50" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                {on && <motion.span layoutId="menu-raya" className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-amarillo-400" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                <m.icono className="relative size-5" strokeWidth={2.2} />
                <span className="relative">{m.texto}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className="mt-auto border-t border-gris-100 p-4">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <Link to="/cuenta" title="Mi cuenta" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg transition hover:opacity-80">
              <Avatar nombre={usuario?.nombre ?? '?'} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{usuario?.nombre}</div>
                <div className="text-xs text-gris-500">{usuario?.rol === 'admin' ? 'Administración' : 'Técnico'}</div>
              </div>
            </Link>
            <button onClick={salir} title="Salir" className="rounded-lg p-2 text-gris-400 transition hover:bg-gris-100 hover:text-rojo"><LogOut className="size-4" /></button>
          </div>
        </div>
      </aside>

      {/* --- móvil: barra de arriba --- */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gris-200/80 bg-white/85 px-4 py-3 backdrop-blur lg:hidden">
        <img src="/logo.png" alt="CLIM ELÉCTRICOS" className="h-8 w-auto" />
        <button onClick={salir} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold text-gris-600 active:bg-gris-100">
          <Avatar nombre={usuario?.nombre ?? '?'} pequeño /> Salir
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>

      {/* --- móvil: barra de abajo --- */}
      <nav className="zona-segura fixed inset-x-0 bottom-0 z-30 border-t border-gris-200/80 bg-white/95 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md">
          {menu.map((m) => {
            const on = activo(m)
            return (
              <NavLink key={m.a} to={m.a} className={clsx('relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold', on ? 'text-azul-600' : 'text-gris-400')}>
                {on && <motion.span layoutId="tab-activo" className="absolute top-0 h-0.5 w-10 rounded-full bg-amarillo-400" />}
                <m.icono className="size-[22px]" strokeWidth={on ? 2.4 : 2} />
                {m.texto}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

function Avatar({ nombre, pequeño = false }: { nombre: string; pequeño?: boolean }) {
  const iniciales = nombre.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()
  return <div className={clsx('grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-azul-500 to-azul-700 font-bold text-white', pequeño ? 'size-7 text-[11px]' : 'size-9 text-sm')}>{iniciales}</div>
}

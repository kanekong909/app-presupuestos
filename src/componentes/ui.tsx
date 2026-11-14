// Piezas pequeñas que se repiten: botón, tarjeta, campo, etiqueta de estado, cargando.
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variante = 'principal' | 'secundario' | 'suave' | 'peligro'

export function Boton({ variante = 'principal', cargando = false, icono, iconoDetras, className, children, disabled, ...resto }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean; icono?: ReactNode; iconoDetras?: ReactNode }) {
  return (
    <button
      {...resto}
      disabled={disabled || cargando}
      className={clsx(
        'group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl px-5 py-3 font-semibold text-[15px] transition',
        'disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]',
        variante === 'principal' && 'bg-azul-500 text-white shadow-[0_6px_20px_-8px_rgb(59_106_185/0.8)] hover:bg-azul-600',
        variante === 'secundario' && 'border border-gris-200 bg-white text-tinta hover:border-azul-200 hover:bg-azul-50',
        variante === 'suave' && 'text-gris-600 hover:bg-gris-100 hover:text-tinta',
        variante === 'peligro' && 'bg-rojo text-white hover:brightness-110',
        className,
      )}
    >
      {variante === 'principal' && (
        // un brillo que cruza el botón al pasar por encima
        <span className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/20 opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100" />
      )}
      {cargando ? <LoaderCircle className="size-4 animate-spin" /> : icono}
      <span>{children}</span>
      {!cargando && iconoDetras}
    </button>
  )
}

export function Tarjeta({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('rounded-2xl border border-gris-200/80 bg-white shadow-tarjeta', className)}>{children}</div>
}

export function Etiqueta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx('text-[11px] font-semibold uppercase tracking-[0.08em] text-gris-500', className)}>{children}</span>
}

const ESTADOS: Record<string, { texto: string; clase: string; punto: string }> = {
  pendiente: { texto: 'En cola', clase: 'bg-gris-100 text-gris-600', punto: 'bg-gris-400' },
  procesando: { texto: 'Preparándose', clase: 'bg-amarillo-100 text-amarillo-600', punto: 'bg-amarillo-400 animate-chispa' },
  listo: { texto: 'Listo', clase: 'bg-azul-50 text-azul-600', punto: 'bg-azul-500' },
  error: { texto: 'Error', clase: 'bg-rojo-50 text-rojo', punto: 'bg-rojo' },
}

export function EstadoTrabajo({ estado }: { estado: string }) {
  const e = ESTADOS[estado] ?? ESTADOS.pendiente
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', e.clase)}>
      <span className={clsx('size-1.5 rounded-full', e.punto)} />
      {e.texto}
    </span>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center gap-3 p-6 text-sm text-gris-500">
      <LoaderCircle className="size-4 animate-spin text-azul-500" /> {texto}
    </div>
  )
}

/** Un mensaje de error que entra con un pequeño temblor. */
export function Aviso({ children, tono = 'error' }: { children: ReactNode; tono?: 'error' | 'info' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4, x: 0 }}
      animate={{ opacity: 1, y: 0, x: tono === 'error' ? [0, -6, 6, -3, 3, 0] : 0 }}
      transition={{ duration: 0.4 }}
      className={clsx('rounded-xl px-4 py-3 text-sm font-medium', tono === 'error' ? 'bg-rojo-50 text-rojo' : 'bg-azul-50 text-azul-700')}
      role={tono === 'error' ? 'alert' : 'status'}
    >
      {children}
    </motion.div>
  )
}

export const entradaClase = 'w-full rounded-xl border border-gris-200 bg-white px-4 py-3 text-[15px] text-tinta placeholder:text-gris-400 transition focus:border-azul-400 focus:outline-none focus:ring-4 focus:ring-azul-100'

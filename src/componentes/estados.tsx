// Etiquetas de estado (presupuesto y línea) y la pantalla de «trabajando…» mientras la IA piensa.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Constructor } from './Constructor'

const PRESUPUESTO: Record<string, { texto: string; clase: string; punto: string }> = {
  BORRADOR: { texto: 'Borrador', clase: 'bg-gris-100 text-gris-600', punto: 'bg-gris-400' },
  REVISION: { texto: 'Por revisar', clase: 'bg-amarillo-100 text-amarillo-600', punto: 'bg-amarillo-400' },
  CALCULADO: { texto: 'Calculado', clase: 'bg-azul-50 text-azul-600', punto: 'bg-azul-500' },
  ENVIADO: { texto: 'Enviado', clase: 'bg-azul-100 text-azul-700', punto: 'bg-celeste' },
  ACEPTADO: { texto: 'Aceptado', clase: 'bg-verde-50 text-verde', punto: 'bg-verde' },
  RECHAZADO: { texto: 'Rechazado', clase: 'bg-rojo-50 text-rojo', punto: 'bg-rojo' },
}

const LINEA: Record<string, { texto: string; clase: string }> = {
  ACEPTADO: { texto: 'Correcta', clase: 'bg-verde-50 text-verde' },
  REVISION: { texto: 'Revisar', clase: 'bg-amarillo-100 text-amarillo-600' },
  DATO_PENDIENTE: { texto: 'Falta un dato', clase: 'bg-amarillo-100 text-amarillo-600' },
  SERVICIO_NO_ENCONTRADO: { texto: 'Servicio no encontrado', clase: 'bg-rojo-50 text-rojo' },
  PRODUCTO_NO_ENCONTRADO: { texto: 'Producto no encontrado', clase: 'bg-rojo-50 text-rojo' },
  DESCARTADO: { texto: 'Descartada', clase: 'bg-gris-100 text-gris-500' },
}

export function EstadoPresupuestoChip({ estado }: { estado: string }) {
  const e = PRESUPUESTO[estado] ?? PRESUPUESTO.BORRADOR
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', e.clase)}>
      <span className={clsx('size-1.5 rounded-full', e.punto)} />
      {e.texto}
    </span>
  )
}

export const nombreEstadoPresupuesto = (estado: string) => PRESUPUESTO[estado]?.texto ?? estado

export function EstadoLineaChip({ estado }: { estado: string }) {
  const e = LINEA[estado] ?? { texto: estado, clase: 'bg-gris-100 text-gris-600' }
  return <span className={clsx('inline-flex rounded-full px-2.5 py-1 text-xs font-semibold', e.clase)}>{e.texto}</span>
}

/** Pantalla que tapa la app mientras la IA trabaja (unos segundos), con mensajes que van cambiando. */
export function Trabajando({ mensajes, visible }: { mensajes: string[]; visible: boolean }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!visible) { setI(0); return }
    const t = setInterval(() => setI((x) => Math.min(x + 1, mensajes.length - 1)), 3500)
    return () => clearInterval(t)
  }, [visible, mensajes.length])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center bg-azul-900/70 px-4 backdrop-blur-sm sm:px-6" role="status" aria-live="polite">
          <motion.div initial={{ scale: 0.94, y: 10 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-flota sm:p-8">
            <Constructor pasos={mensajes} paso={i} />
            <div className="mt-4 h-14">
              <AnimatePresence mode="wait">
                <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="font-display text-lg font-bold text-tinta">
                  {mensajes[i]}
                </motion.p>
              </AnimatePresence>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gris-400">{mensajes.length > 1 ? `Paso ${i + 1} de ${mensajes.length}` : 'Un momento'}</p>
            <p className="mt-1 text-sm text-gris-500">Puede tardar unos segundos.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

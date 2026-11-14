// EL CIRCUITO — el progreso de un presupuesto como una línea de corriente que se va «encendiendo» de paso en paso,
// con una chispa amarilla que la recorre. Es el sello de la app.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, X, Zap } from 'lucide-react'

export interface PasoCircuito { clave: string; texto: string; detalle: string }

/** Los pasos de un presupuesto entero; una edición solo monta y guarda. */
export const PASOS_PRESUPUESTO: PasoCircuito[] = [
  { clave: 'm3_ia', texto: 'Entendiendo el pedido', detalle: 'La IA lee lo que pide el cliente' },
  { clave: 'm35_catalogo', texto: 'Buscando en el catálogo', detalle: 'Precios de material y productos sugeridos' },
  { clave: 'm4_motor', texto: 'Calculando', detalle: 'Mano de obra, material, margen e IVA' },
  { clave: 'm45_preguntas', texto: 'Viendo qué falta', detalle: 'Las preguntas para cerrarlo' },
  { clave: 'm5_paginas', texto: 'Montando el presupuesto', detalle: 'El interno y la versión del cliente' },
  { clave: 'm6_guardar', texto: 'Guardando', detalle: 'Número y registro' },
]
export const PASOS_EDICION: PasoCircuito[] = PASOS_PRESUPUESTO.slice(4)

const ALTO = 72 // alto de cada paso (px): la línea se mide con esto

export function Circuito({ pasos, actual, estado }: { pasos: PasoCircuito[]; actual: number; estado: 'pendiente' | 'procesando' | 'listo' | 'error' }) {
  const n = pasos.length
  const hecho = estado === 'listo'
  const idx = hecho ? n - 1 : Math.max(0, actual)
  const llenado = n > 1 ? (idx / (n - 1)) * 100 : 100
  const enMarcha = estado === 'procesando' || estado === 'pendiente'

  return (
    <div className="relative">
      {/* la pista (gris) y la corriente (azul → amarillo) */}
      <div className="absolute left-[19px] w-0.5 rounded-full bg-gris-200" style={{ top: ALTO / 2, height: (n - 1) * ALTO }} />
      <motion.div
        className="absolute left-[19px] w-0.5 origin-top rounded-full bg-gradient-to-b from-azul-500 via-azul-400 to-amarillo-400"
        style={{ top: ALTO / 2 }}
        initial={{ height: 0 }}
        animate={{ height: ((n - 1) * ALTO * llenado) / 100 }}
        transition={{ type: 'spring', stiffness: 60, damping: 18 }}
      />
      {/* la chispa que recorre la corriente mientras trabaja */}
      {enMarcha && llenado > 0 && (
        <motion.div
          className="absolute left-[16px] size-2 rounded-full bg-amarillo-400 shadow-[0_0_12px_4px_rgb(251_198_70/0.7)]"
          initial={{ top: ALTO / 2 - 4, opacity: 0 }}
          animate={{ top: [ALTO / 2 - 4, ALTO / 2 - 4 + ((n - 1) * ALTO * llenado) / 100], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.2 }}
        />
      )}

      <ol className="relative">
        {pasos.map((p, i) => {
          const estadoPaso = hecho || i < idx ? 'hecho' : i === idx ? (estado === 'error' ? 'error' : 'activo') : 'futuro'
          return (
            <li key={p.clave} className="flex items-center gap-4" style={{ height: ALTO }}>
              <Nodo estado={estado === 'pendiente' && i === 0 ? 'espera' : estadoPaso} numero={i + 1} />
              <div className="min-w-0">
                <div className={clsx('font-display text-[15px] font-bold transition-colors',
                  estadoPaso === 'futuro' ? 'text-gris-400' : estadoPaso === 'error' ? 'text-rojo' : 'text-tinta')}>
                  {p.texto}
                  {estadoPaso === 'activo' && enMarcha && <Puntos />}
                </div>
                <div className={clsx('text-[13px]', estadoPaso === 'futuro' ? 'text-gris-300' : 'text-gris-500')}>{p.detalle}</div>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Nodo({ estado, numero }: { estado: 'hecho' | 'activo' | 'futuro' | 'error' | 'espera'; numero: number }) {
  return (
    <div className="relative grid size-10 shrink-0 place-items-center">
      {estado === 'activo' && (
        <motion.span
          className="absolute inset-0 rounded-full bg-amarillo-400/40"
          animate={{ scale: [1, 1.55], opacity: [0.7, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      <motion.div
        layout
        className={clsx('relative grid size-10 place-items-center rounded-full border-2 text-sm font-bold transition-colors duration-300',
          estado === 'hecho' && 'border-azul-500 bg-azul-500 text-white',
          estado === 'activo' && 'border-amarillo-400 bg-amarillo-400 text-azul-900 shadow-[0_0_0_4px_rgb(251_198_70/0.25)]',
          estado === 'futuro' && 'border-gris-200 bg-white text-gris-400',
          estado === 'espera' && 'border-dashed border-azul-200 bg-white text-azul-400',
          estado === 'error' && 'border-rojo bg-rojo text-white')}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={estado} initial={{ scale: 0.4, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
            {estado === 'hecho' ? <Check className="size-5" strokeWidth={3} /> : estado === 'activo' ? <Zap className="size-5 fill-current" /> : estado === 'error' ? <X className="size-5" strokeWidth={3} /> : numero}
          </motion.span>
        </AnimatePresence>
      </motion.div>
    </div>
  )
}

function Puntos() {
  return (
    <span className="ml-0.5 inline-flex gap-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="inline-block" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}>.</motion.span>
      ))}
    </span>
  )
}

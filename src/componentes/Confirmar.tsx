// CONFIRMAR — un cuadro para pedir confirmación antes de una acción (en lugar del aviso feo del navegador).
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { Boton } from './ui'

interface Props {
  abierto: boolean
  titulo: string
  icono?: ReactNode
  /** Lo que va a pasar, en una o dos frases claras. */
  children: ReactNode
  textoConfirmar?: string
  /** «peligro» para lo que borra; «principal» para lo demás. */
  tono?: 'principal' | 'peligro'
  cargando?: boolean
  alConfirmar: () => void
  alCancelar: () => void
}

export function Confirmar({ abierto, titulo, icono, children, textoConfirmar = 'Confirmar', tono = 'principal', cargando, alConfirmar, alCancelar }: Props) {
  useEffect(() => {
    if (!abierto) return
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') alCancelar() }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [abierto, alCancelar])

  return (
    <AnimatePresence>
      {abierto && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]" role="alertdialog" aria-modal="true" aria-label={titulo}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={alCancelar}>
          <motion.div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
            initial={{ opacity: 0, scale: 0.94, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}>
            {icono && <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-amarillo-100 text-amarillo-600">{icono}</div>}
            <h2 className="font-display text-lg font-extrabold">{titulo}</h2>
            <div className="mt-2 text-sm leading-relaxed text-gris-500">{children}</div>
            <div className="mt-5 flex justify-center gap-2">
              <Boton variante="suave" className="!px-5 !py-2 text-sm" onClick={alCancelar}>Cancelar</Boton>
              <Boton variante={tono} className="!px-5 !py-2 text-sm" cargando={cargando} onClick={alConfirmar} autoFocus>{textoConfirmar}</Boton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

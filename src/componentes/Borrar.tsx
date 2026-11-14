// Botón de borrar con doble confirmación: el primer toque lo «arma» («¿Seguro?») y el segundo borra. Se desarma solo a los 4 segundos.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

export function BorrarConfirmando({ alBorrar, cargando = false, texto = 'Eliminar', textoSeguro = '¿Seguro? Eliminar', soloIcono = false, titulo, className }:
  { alBorrar: () => void; cargando?: boolean; texto?: string; textoSeguro?: string; soloIcono?: boolean; titulo?: string; className?: string }) {
  const [armado, setArmado] = useState(false)
  useEffect(() => {
    if (!armado) return
    const t = setTimeout(() => setArmado(false), 4000)
    return () => clearTimeout(t)
  }, [armado])

  return (
    <button type="button" disabled={cargando} title={titulo ?? texto} aria-label={titulo ?? texto}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (armado) { setArmado(false); alBorrar() } else setArmado(true) }}
      className={clsx('inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition active:scale-95 disabled:opacity-60',
        soloIcono ? 'size-9' : 'px-3 py-2',
        armado ? 'bg-rojo text-white' : 'text-gris-400 hover:bg-rojo-50 hover:text-rojo', className)}>
      {cargando ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
      <AnimatePresence initial={false}>
        {armado && !soloIcono && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} className="overflow-hidden whitespace-nowrap">{textoSeguro}</motion.span>}
      </AnimatePresence>
      {!armado && !soloIcono && <span>{texto}</span>}
    </button>
  )
}

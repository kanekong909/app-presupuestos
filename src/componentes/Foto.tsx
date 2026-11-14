// FOTO — la miniatura de un producto (de la web del proveedor). Al pulsarla se abre el VISOR: la foto grande, con flechas para pasar a la anterior o la siguiente
// cuando hay varias (una lista de productos). Si no hay foto o no carga, no se pinta nada (o se pinta el icono de relleno).
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

export interface FotoItem { src: string; alt: string; detalle?: string }

export function Foto({ src, alt, className, relleno, galeria, indice }: { src?: string | null; alt: string; className?: string; relleno?: ReactNode; galeria?: FotoItem[]; indice?: number }) {
  const [fallo, setFallo] = useState(false)
  const [visor, setVisor] = useState(false)
  if (!src || fallo) return <>{relleno ?? null}</>
  const enGaleria = !!galeria && galeria.length > 0 && indice !== undefined && indice >= 0
  return (
    <>
      <button type="button" onClick={() => setVisor(true)} title="Ver la foto más grande" aria-label={'Ver la foto de ' + alt} className={clsx('block shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-gris-200 bg-white transition hover:border-azul-400', className)}>
        <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFallo(true)} className="size-full object-contain p-0.5" />
      </button>
      {visor && <VisorFotos fotos={enGaleria ? galeria! : [{ src, alt }]} inicio={enGaleria ? indice : 0} alCerrar={() => setVisor(false)} />}
    </>
  )
}

/** El visor de fotos: la imagen grande sobre fondo oscuro. Flechas (o las del teclado) para pasar de una a otra; Esc o un clic fuera para cerrar. */
export function VisorFotos({ fotos, inicio = 0, alCerrar }: { fotos: FotoItem[]; inicio?: number; alCerrar: () => void }) {
  const [i, setI] = useState(Math.min(Math.max(0, inicio), Math.max(0, fotos.length - 1)))
  const [fallo, setFallo] = useState(false)
  const hay = fotos.length > 1
  const ir = useCallback((d: number) => { setFallo(false); setI((x) => (x + d + fotos.length) % fotos.length) }, [fotos.length])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar()
      else if (hay && e.key === 'ArrowLeft') ir(-1)
      else if (hay && e.key === 'ArrowRight') ir(1)
    }
    window.addEventListener('keydown', tecla)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'   // la página de detrás no se mueve mientras se mira la foto
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes }
  }, [alCerrar, hay, ir])
  const f = fotos[i]
  if (!f) return null
  return (
    <AnimatePresence>
      <motion.div key="visor" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
        className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={'Foto de ' + f.alt} onClick={alCerrar}>
        <div className="flex items-start justify-between gap-3 p-3 text-white sm:p-4" onClick={(e) => e.stopPropagation()}>
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-snug sm:text-base [overflow-wrap:anywhere]">{f.alt}</div>
            {f.detalle && <div className="text-xs text-white/70">{f.detalle}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {hay && <span className="cifras mr-1 text-xs text-white/70">{i + 1} / {fotos.length}</span>}
            <a href={f.src} target="_blank" rel="noopener noreferrer" className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white" title="Abrir en una pestaña nueva" aria-label="Abrir la foto en una pestaña nueva"><ExternalLink className="size-5" /></a>
            <button type="button" onClick={alCerrar} className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white" aria-label="Cerrar"><X className="size-6" /></button>
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4 sm:px-14">
          {fallo
            ? <p className="text-sm text-white/80" onClick={(e) => e.stopPropagation()}>No se ha podido cargar esta foto.</p>
            : <img key={f.src} src={f.src} alt={f.alt} referrerPolicy="no-referrer" onError={() => setFallo(true)} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-xl bg-white object-contain p-2 shadow-2xl" />}
          {hay && (
            <>
              <button type="button" onClick={(e) => { e.stopPropagation(); ir(-1) }} className="absolute left-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white transition hover:bg-black/70 sm:left-3" aria-label="Foto anterior"><ChevronLeft className="size-6" /></button>
              <button type="button" onClick={(e) => { e.stopPropagation(); ir(1) }} className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white transition hover:bg-black/70 sm:right-3" aria-label="Foto siguiente"><ChevronRight className="size-6" /></button>
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

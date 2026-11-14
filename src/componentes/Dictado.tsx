// DICTADO — un botón de micrófono: hablas y el texto se escribe solo. Usa el reconocimiento de voz del propio navegador
// (gratis, sin cuentas: funciona en Chrome y Edge, en ordenador y móvil; en Firefox no existe y el botón no sale).
// Necesita https (o localhost) y que la persona dé permiso al micrófono la primera vez.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

// El navegador no trae los tipos de esta API: solo lo que se usa aquí
interface Resultado { isFinal: boolean; 0: { transcript: string } }
interface EventoVoz { resultIndex: number; results: ArrayLike<Resultado> }
interface Reconocedor {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((e: EventoVoz) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void; stop: () => void
}
type ConstructorVoz = new () => Reconocedor

const constructorVoz = (): ConstructorVoz | null => {
  const w = window as unknown as { SpeechRecognition?: ConstructorVoz; webkitSpeechRecognition?: ConstructorVoz }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const ERRORES: Record<string, string> = {
  'not-allowed': 'No hay permiso para el micrófono. Actívalo en el candado de la barra de direcciones.',
  'service-not-allowed': 'El navegador no deja usar el dictado aquí.',
  'audio-capture': 'No se encuentra ningún micrófono.',
  network: 'El dictado necesita internet.',
}

/** @param alTexto  se llama con cada frase terminada (para añadirla al campo) */
/** @param etiqueta  si se da, el botón es una pastilla con ese texto («Dictar con la voz») en vez de un círculo solo con el micrófono */
export function Dictado({ alTexto, className, etiqueta }: { alTexto: (texto: string) => void; className?: string; etiqueta?: string }) {
  const Voz = constructorVoz()
  const [escuchando, setEscuchando] = useState(false)
  const [parcial, setParcial] = useState('')
  const reconocedor = useRef<Reconocedor | null>(null)
  const alTextoRef = useRef(alTexto)
  alTextoRef.current = alTexto

  useEffect(() => () => reconocedor.current?.stop(), [])
  if (!Voz) return null   // este navegador no tiene dictado

  function empezar() {
    if (!Voz) return
    const r = new Voz()
    r.lang = 'es-ES'
    r.continuous = true
    r.interimResults = true
    r.onresult = (e) => {
      let provisional = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const frase = e.results[i][0].transcript
        if (e.results[i].isFinal) alTextoRef.current(frase.trim())
        else provisional += frase
      }
      setParcial(provisional)
    }
    r.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') toast.error(ERRORES[e.error] ?? 'El dictado ha fallado. Inténtalo otra vez.')
    }
    r.onend = () => { setEscuchando(false); setParcial('') }
    reconocedor.current = r
    try { r.start(); setEscuchando(true) } catch { toast.error('No se ha podido empezar a escuchar.') }
  }

  const boton = etiqueta ? (
    <button type="button" onClick={() => (escuchando ? reconocedor.current?.stop() : empezar())} aria-pressed={escuchando}
      className={clsx('inline-flex items-center gap-2.5 rounded-full border py-2 pl-2 pr-4 text-sm font-semibold transition active:scale-95',
        escuchando ? 'border-rojo/30 bg-rojo-50 text-rojo' : 'border-azul-200 bg-azul-50 text-azul-700 hover:bg-azul-100')}>
      <span className={clsx('relative grid size-8 place-items-center rounded-full text-white', escuchando ? 'bg-rojo' : 'bg-azul-500')}>
        {escuchando && <motion.span className="absolute inset-0 rounded-full bg-rojo/40" animate={{ scale: [1, 1.6], opacity: [0.6, 0] }} transition={{ duration: 1.2, repeat: Infinity }} />}
        {escuchando ? <Square className="relative size-3.5 fill-current" /> : <Mic className="relative size-4" />}
      </span>
      {escuchando ? 'Parar' : etiqueta}
    </button>
  ) : (
    <button type="button" onClick={() => (escuchando ? reconocedor.current?.stop() : empezar())}
      aria-label={escuchando ? 'Parar el dictado' : 'Dictar con la voz'} aria-pressed={escuchando} title={escuchando ? 'Parar' : 'Dictar con la voz'}
      className={clsx('relative grid size-10 shrink-0 place-items-center rounded-full transition active:scale-95', escuchando ? 'bg-rojo text-white' : 'bg-azul-50 text-azul-600 hover:bg-azul-100')}>
      {escuchando && <motion.span className="absolute inset-0 rounded-full bg-rojo/40" animate={{ scale: [1, 1.7], opacity: [0.6, 0] }} transition={{ duration: 1.2, repeat: Infinity }} />}
      {escuchando ? <Square className="relative size-4 fill-current" /> : <Mic className="relative size-5" />}
    </button>
  )

  return (
    <div className={clsx('flex items-center gap-2', className)}>
      {boton}
      <AnimatePresence>
        {escuchando && (
          <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="max-w-56 truncate text-xs text-gris-500" aria-live="polite">
            {parcial || 'Escuchando… habla con normalidad'}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

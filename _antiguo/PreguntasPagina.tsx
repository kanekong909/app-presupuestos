// PREGUNTAS — lo que falta para cerrar el presupuesto. Una tarjeta por pregunta, con el control que toca a cada tipo,
// una barra que se va llenando al contestar y el botón de recalcular siempre a mano (abajo).
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check, CircleDollarSign, FileText, RefreshCw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, ErrorApi, type Pregunta, type Preguntas, type Trabajo } from '../lib/api'

export function PreguntasPagina() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const q = useQuery({ queryKey: ['preguntas', id], queryFn: () => api<{ preguntas: Preguntas }>('preguntas/' + id).then((r) => r.preguntas) })
  const [resp, setResp] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const enviar = useMutation({
    mutationFn: (respuestas: Record<string, string>) => api<{ sin_cambios?: boolean; presupuesto_id?: string; trabajo?: Trabajo }>('preguntas/' + id, { metodo: 'POST', cuerpo: { respuestas } }),
    onSuccess: (r) => (r.trabajo ? navegar('/trabajos/' + r.trabajo.id) : navegar('/presupuestos/' + r.presupuesto_id)),
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido enviar.'),
  })

  if (q.isLoading) return <Cargando texto="Cargando las preguntas…" />
  if (q.error || !q.data) return <Aviso>{(q.error as Error)?.message ?? 'No encuentro estas preguntas.'}</Aviso>
  const g = q.data
  const lista = g.lista
  const contestadas = lista.filter((p) => (resp[p.n] ?? '').trim() !== '').length
  const hayAlgo = contestadas > 0 || (resp[g.extra.n] ?? '').trim() !== ''
  const limpias = Object.fromEntries(Object.entries(resp).filter(([, v]) => v.trim() !== ''))

  return (
    <div className="mx-auto max-w-3xl pb-28">
      {g.presupuesto_id && <Link to={'/presupuestos/' + g.presupuesto_id} className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 transition hover:text-azul-600"><ArrowLeft className="size-4" /> El presupuesto</Link>}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
        <Etiqueta>{g.ronda > 1 ? `Ronda ${g.ronda}` : 'Para cerrarlo'}</Etiqueta>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Faltan unos datos</h1>
        <p className="mt-2 text-gris-500">{g.encargo}</p>
      </motion.div>

      {/* cuánto falta */}
      <div className="mt-6 flex items-center gap-4">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-gris-200">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-azul-500 to-amarillo-400" initial={{ width: 0 }} animate={{ width: `${lista.length ? (contestadas / lista.length) * 100 : 0}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
        </div>
        <span className="cifras text-sm font-semibold text-gris-500">{contestadas} de {lista.length}</span>
      </div>
      <p className="mt-2 text-[13px] text-gris-500">Contesta lo que sepas; lo demás se puede dejar en blanco.</p>

      <div className="mt-6 flex flex-col gap-4">
        {lista.map((p, i) => (
          <motion.div key={p.n} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
            <TarjetaPregunta p={p} valor={resp[p.n] ?? ''} cambiar={(v) => setResp({ ...resp, [p.n]: v })} />
          </motion.div>
        ))}
        <Tarjeta className="p-5 sm:p-6">
          <label htmlFor="extra" className="flex items-center gap-2 font-display font-bold"><Sparkles className="size-4 text-amarillo-600" /> {g.extra.etiqueta}</label>
          <textarea id="extra" className={entradaClase + ' mt-3 min-h-24'} value={resp[g.extra.n] ?? ''} onChange={(e) => setResp({ ...resp, [g.extra.n]: e.target.value })}
            placeholder="Por ejemplo: el cliente tiene prisa, la fachada da a la calle…" />
        </Tarjeta>
      </div>
      {error && <div className="mt-5"><Aviso>{error}</Aviso></div>}

      {/* barra de acciones, siempre a la vista */}
      <div className="fixed inset-x-0 bottom-[64px] z-20 border-t border-gris-200/80 bg-white/90 backdrop-blur lg:bottom-0 lg:left-64">
        <div className="mx-auto flex max-w-3xl flex-col-reverse gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          {g.presupuesto_id && <Boton variante="suave" icono={<FileText className="size-4" />} onClick={() => navegar('/presupuestos/' + g.presupuesto_id)}>Ver tal como está</Boton>}
          <Boton cargando={enviar.isPending} disabled={!hayAlgo} icono={<RefreshCw className="size-4" />} onClick={() => { setError(''); enviar.mutate(limpias) }} className="sm:min-w-64">
            {hayAlgo ? `Recalcular con ${contestadas || 'tus'} ${contestadas === 1 ? 'respuesta' : 'respuestas'}` : 'Contesta alguna para recalcular'}
          </Boton>
        </div>
      </div>
    </div>
  )
}

function TarjetaPregunta({ p, valor, cambiar }: { p: Pregunta; valor: string; cambiar: (v: string) => void }) {
  const hecha = valor.trim() !== ''
  return (
    <Tarjeta className={clsx('p-5 transition sm:p-6', hecha && 'border-azul-200 ring-4 ring-azul-50')}>
      <div className="flex items-start gap-3">
        <div className={clsx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-colors', hecha ? 'bg-azul-500 text-white' : 'bg-gris-100 text-gris-500')}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={hecha ? 'si' : 'no'} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
              {hecha ? <Check className="size-4" strokeWidth={3} /> : p.n.replace('q', '')}
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[16px] font-bold leading-snug">{p.etiqueta}</h2>
            {p.obligatoria && <span className="inline-flex items-center gap-1 rounded-full bg-amarillo-100 px-2 py-0.5 text-[11px] font-bold text-amarillo-600"><CircleDollarSign className="size-3" /> Cambia el precio</span>}
          </div>
          {p.producto && <p className="mt-0.5 text-[13px] text-gris-500">{p.producto}</p>}
          <div className="mt-4">
            {p.tipo === 'si_no' ? (
              <div className="grid grid-cols-2 gap-2 sm:max-w-xs">
                {p.opciones.map((o) => <Opcion key={o} activo={valor === o} onClick={() => cambiar(valor === o ? '' : o)}>{o}</Opcion>)}
              </div>
            ) : p.tipo === 'opciones' || p.tipo === 'modelo' ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {p.opciones.map((o) => <Opcion key={o} activo={valor === o} onClick={() => cambiar(valor === o ? '' : o)} izquierda>{o}</Opcion>)}
              </div>
            ) : (
              <input className={entradaClase + (p.tipo === 'numero' ? ' cifras sm:max-w-xs' : '')} value={valor} onChange={(e) => cambiar(e.target.value)}
                inputMode={p.tipo === 'numero' ? 'decimal' : 'text'} placeholder={p.ayuda ?? (p.tipo === 'numero' ? 'Número' : '')} />
            )}
          </div>
        </div>
      </div>
    </Tarjeta>
  )
}

function Opcion({ activo, onClick, izquierda = false, children }: { activo: boolean; onClick: () => void; izquierda?: boolean; children: string }) {
  return (
    <button type="button" onClick={onClick}
      className={clsx('relative flex items-center gap-2 overflow-hidden rounded-xl border px-4 py-3 text-sm font-semibold transition active:scale-[0.98]',
        izquierda ? 'justify-start text-left' : 'justify-center',
        activo ? 'border-azul-500 bg-azul-500 text-white shadow-[0_6px_16px_-8px_rgb(59_106_185/0.9)]' : 'border-gris-200 bg-white text-tinta hover:border-azul-200 hover:bg-azul-50')}>
      <span className={clsx('grid size-4 shrink-0 place-items-center rounded-full border-2 transition', activo ? 'border-amarillo-400 bg-amarillo-400' : 'border-gris-300')}>
        {activo && <span className="size-1.5 rounded-full bg-azul-900" />}
      </span>
      <span>{children}</span>
    </button>
  )
}

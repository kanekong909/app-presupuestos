// SERVICIOS DE SERVICIOS CLIM — buscar entre los servicios ya completados (con diagnóstico, trabajo realizado y observaciones), verlos y empezar un presupuesto a partir de lo que escribió el técnico.
// Solo lectura: no cambia nada en Servicios Clim. Si esa conexión no está configurada, no se pinta nada.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ChevronLeft, ChevronRight, ClipboardList, Loader2, Search, Video, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, type ServicioClimDetalle, type ServicioClimResumen } from '../lib/api'
import { Foto } from './Foto'
import { Aviso, Boton } from './ui'
import type { ClienteBuscado } from './BuscadorCliente'

export interface ServicioElegido { id: number; codigo: string; cliente: ClienteBuscado | null; texto: string }

/** El texto del pedido con lo que escribió el técnico (diagnóstico, trabajo realizado y observaciones), para que la IA lo interprete. */
export function textoDelServicio(s: ServicioClimDetalle): string {
  return s.visitas.map((v) => [
    s.visitas.length > 1 && v.tecnico ? `Técnico ${v.tecnico}:` : '',
    `Diagnóstico: ${v.diagnostico}`, `Trabajo realizado: ${v.trabajo}`, `Observaciones: ${v.observaciones}`,
  ].filter(Boolean).join('\n')).join('\n\n')
}

const fechaCorta = (f: string | null) => (f ? new Date(f + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'sin fecha')

export function BuscadorServicioClim({ alElegir }: { alElegir: (s: ServicioElegido) => void }) {
  const [abierto, setAbierto] = useState(false)
  const estado = useQuery({ queryKey: ['servicios-clim', 'estado'], queryFn: () => api<{ disponible: boolean }>('servicios-clim?estado=1'), staleTime: 10 * 60_000 })
  if (!estado.data?.disponible) return null
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="group flex w-full items-center gap-3 rounded-2xl border border-dashed border-azul-300 bg-azul-50/50 px-4 py-3.5 text-left transition hover:border-azul-400 hover:bg-azul-50 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-azul-600 shadow-sm"><ClipboardList className="size-5" /></span>
        <span className="min-w-0">
          <span className="block text-[15px] font-bold">Empezar desde un servicio ya hecho</span>
          <span className="block text-xs text-gris-500">Busca un servicio completado en Servicios Clim y usa lo que escribió el técnico: diagnóstico, trabajo realizado y observaciones.</span>
        </span>
        <ChevronRight className="ml-auto size-5 shrink-0 text-azul-500 transition group-hover:translate-x-0.5" />
      </button>
      <AnimatePresence>{abierto && <Panel alCerrar={() => setAbierto(false)} alElegir={(s) => { setAbierto(false); alElegir(s) }} />}</AnimatePresence>
    </>
  )
}

function Panel({ alCerrar, alElegir }: { alCerrar: () => void; alElegir: (s: ServicioElegido) => void }) {
  const [texto, setTexto] = useState('')
  const [buscado, setBuscado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [elegido, setElegido] = useState<number | null>(null)
  useEffect(() => { const t = setTimeout(() => { setBuscado(texto.trim()); setPagina(1) }, 300); return () => clearTimeout(t) }, [texto])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') alCerrar() }
    window.addEventListener('keydown', tecla)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes }
  }, [alCerrar])

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-azul-900/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Servicios completados de Servicios Clim" onClick={alCerrar}>
      <motion.div initial={{ y: 24 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[86vh] sm:max-w-3xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3 border-b border-gris-100 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {elegido !== null && <button type="button" onClick={() => setElegido(null)} className="grid size-9 shrink-0 place-items-center rounded-full text-gris-500 transition hover:bg-gris-100" aria-label="Volver a la lista"><ArrowLeft className="size-5" /></button>}
            <h2 className="truncate font-display text-lg font-bold">{elegido === null ? 'Servicios completados' : 'Servicio'}</h2>
          </div>
          <button type="button" onClick={alCerrar} className="grid size-9 shrink-0 place-items-center rounded-full text-gris-500 transition hover:bg-gris-100" aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        {elegido === null
          ? <Lista texto={texto} setTexto={setTexto} buscado={buscado} pagina={pagina} setPagina={setPagina} alAbrir={setElegido} />
          : <Detalle id={elegido} alElegir={alElegir} />}
      </motion.div>
    </motion.div>
  )
}

function Lista({ texto, setTexto, buscado, pagina, setPagina, alAbrir }: { texto: string; setTexto: (t: string) => void; buscado: string; pagina: number; setPagina: (p: number) => void; alAbrir: (id: number) => void }) {
  const q = useQuery({
    queryKey: ['servicios-clim', 'lista', buscado, pagina],
    queryFn: () => api<{ total: number; paginas: number; servicios: ServicioClimResumen[] }>(`servicios-clim?q=${encodeURIComponent(buscado)}&pagina=${pagina}`),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <div className="border-b border-gris-100 px-4 py-3 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
          <input autoFocus type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cliente, dirección, código o algo de lo que escribió el técnico…" aria-label="Buscar un servicio"
            className="w-full rounded-xl border border-gris-200 bg-white py-2.5 pl-10 pr-10 text-sm focus:border-azul-400 focus:outline-none focus:ring-4 focus:ring-azul-100" />
          {q.isFetching && <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-gris-400" />}
        </div>
        <p className="mt-1.5 text-xs text-gris-500">Solo salen los servicios completados que tienen diagnóstico, trabajo realizado y observaciones. {q.data ? `${q.data.total} encontrados.` : ''}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {q.error && <div className="p-4"><Aviso>{(q.error as Error).message}</Aviso></div>}
        {q.data?.servicios.length === 0 && <p className="p-10 text-center text-sm text-gris-500">{buscado ? `Ningún servicio completado encaja con «${buscado}».` : 'Todavía no hay servicios completados con esos tres datos.'}</p>}
        <ul className={clsx('divide-y divide-gris-100 transition-opacity', q.isPlaceholderData && 'opacity-60')}>
          {q.data?.servicios.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => alAbrir(s.id)} className="block w-full px-4 py-3.5 text-left transition hover:bg-azul-50/50 sm:px-6">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="font-semibold">{s.cliente || 'Sin cliente'}</span>
                  <span className="cifras text-xs text-gris-500">{s.codigo} · {fechaCorta(s.fecha)}</span>
                </div>
                {s.direccion && <div className="text-xs text-gris-500">{s.direccion}</div>}
                <p className="mt-1 line-clamp-2 text-sm text-gris-700">{s.diagnostico}</p>
                {s.presupuestos.length > 0 && <span className="mt-1.5 inline-block rounded-full bg-amarillo-100 px-2 py-0.5 text-[11px] font-semibold text-[#7a4e00]">Ya tiene presupuesto: {s.presupuestos.map((p) => p.numero).join(', ')}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {q.data && q.data.paginas > 1 && (
        <div className="flex items-center justify-between border-t border-gris-100 px-4 py-2.5 text-sm sm:px-6">
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<ChevronLeft className="size-4" />} disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</Boton>
          <span className="cifras text-gris-500">Página {pagina} de {q.data.paginas}</span>
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs" iconoDetras={<ChevronRight className="size-4" />} disabled={pagina >= q.data.paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</Boton>
        </div>
      )}
    </>
  )
}

function Detalle({ id, alElegir }: { id: number; alElegir: (s: ServicioElegido) => void }) {
  const q = useQuery({ queryKey: ['servicios-clim', 'detalle', id], queryFn: () => api<{ servicio: ServicioClimDetalle }>('servicios-clim/' + id) })
  if (q.isLoading) return <div className="grid flex-1 place-items-center p-10"><Loader2 className="size-6 animate-spin text-azul-500" /></div>
  if (q.error || !q.data) return <div className="p-4"><Aviso>{(q.error as Error)?.message ?? 'No se ha podido abrir el servicio.'}</Aviso></div>
  const s = q.data.servicio
  const cliente = s.cliente
  const usar = () => alElegir({ id: s.id, codigo: s.codigo, cliente, texto: textoDelServicio(s) })
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <div className="font-display text-xl font-bold">{cliente?.nombre || 'Sin cliente'}</div>
          <div className="cifras text-xs text-gris-500">{s.codigo} · {fechaCorta(s.fecha)}</div>
        </div>
        <div className="mt-0.5 text-sm text-gris-500">{[cliente?.telefono, cliente?.email, s.direccion || cliente?.direccion].filter(Boolean).join(' · ')}</div>
        {s.descripcion && <p className="mt-2 rounded-xl bg-gris-50 p-3 text-sm text-gris-700"><span className="font-semibold">Servicio: </span>{s.descripcion}</p>}
        {s.presupuestos.length > 0 && (
          <div className="mt-3 rounded-xl bg-amarillo-100/70 p-3 text-sm text-[#7a4e00]">
            Ya hay {s.presupuestos.length === 1 ? 'un presupuesto' : 'presupuestos'} de este servicio: {s.presupuestos.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link to={'/presupuestos/' + p.id} className="font-bold underline">{p.numero}</Link></span>)}. Puedes crear otro si hace falta.
          </div>
        )}
        {s.visitas.map((v, i) => (
          <section key={i} className="mt-4">
            {(s.visitas.length > 1 || v.tecnico) && <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gris-500">{v.tecnico ? 'Técnico: ' + v.tecnico : 'Visita'}{v.fecha ? ' · ' + fechaCorta(v.fecha) : ''}</div>}
            {([['Diagnóstico', v.diagnostico], ['Trabajo realizado', v.trabajo], ['Observaciones', v.observaciones]] as const).map(([titulo, t]) => (
              <div key={titulo} className="mb-3">
                <h3 className="text-sm font-bold text-azul-700">{titulo}</h3>
                <p className="mt-0.5 whitespace-pre-line text-sm text-gris-700 [overflow-wrap:anywhere]">{t}</p>
              </div>
            ))}
            <Evidencias evidencias={v.evidencias} />
          </section>
        ))}
      </div>
      <div className="border-t border-gris-100 bg-white px-4 py-3 sm:px-6">
        <Boton className="w-full" onClick={usar} icono={<ClipboardList className="size-5" />}>Usar para el presupuesto</Boton>
        <p className="mt-1.5 text-center text-xs text-gris-500">Se rellenan el cliente y el pedido; puedes cambiar lo que quieras antes de interpretarlo.</p>
      </div>
    </>
  )
}

function Evidencias({ evidencias }: { evidencias: ServicioClimDetalle['visitas'][number]['evidencias'] }) {
  if (evidencias.length === 0) return null
  const fotos = evidencias.filter((e) => e.tipo === 'foto' && e.url).map((e) => ({ src: e.url as string, alt: 'Evidencia' }))
  const videos = evidencias.filter((e) => e.tipo === 'video')
  const sinDireccion = evidencias.filter((e) => !e.url).length
  return (
    <div>
      <h3 className="text-sm font-bold text-azul-700">Evidencias ({evidencias.length})</h3>
      {fotos.length > 0 && (
        <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {fotos.map((f, i) => <Foto key={f.src} src={f.src} alt={`Evidencia ${i + 1}`} galeria={fotos.map((x, k) => ({ ...x, alt: `Evidencia ${k + 1} de ${fotos.length}` }))} indice={i} className="aspect-square !size-auto w-full" />)}
        </div>
      )}
      {videos.filter((v) => v.url).map((v, i) => <a key={i} href={v.url as string} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-azul-600 hover:underline"><Video className="size-4" /> Ver vídeo {i + 1}</a>)}
      {sinDireccion > 0 && <p className="mt-1.5 text-xs text-gris-500">{sinDireccion === evidencias.length ? 'Las fotos y vídeos están en Servicios Clim.' : `${sinDireccion} más están en Servicios Clim.`}</p>}
    </div>
  )
}

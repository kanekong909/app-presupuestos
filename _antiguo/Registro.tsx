// REGISTRO — todos los presupuestos con su número, cliente, total y estado. Filtros, CSV y la ficha de cada uno.
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { ArrowLeft, ChevronRight, Download, ExternalLink, FileText, MessageSquarePlus, Search, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { NumeroAnimado } from '../componentes/NumeroAnimado'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, descargar, ErrorApi, type EventoRegistro, type FilaRegistro } from '../lib/api'
import { eur, haceCuanto } from '../lib/formato'

const COLOR_ESTADO: Record<string, string> = {
  generando: 'bg-amarillo-100 text-amarillo-600', borrador: 'bg-amarillo-100 text-amarillo-600', listo: 'bg-azul-50 text-azul-600', enviado: 'bg-sky-100 text-sky-700',
  aceptado: 'bg-verde-50 text-verde', facturado: 'bg-emerald-100 text-emerald-800', rechazado: 'bg-rojo-50 text-rojo', error: 'bg-rojo-50 text-rojo',
}
export function ChipEstado({ estado, texto }: { estado: string; texto?: string }) {
  return <span className={clsx('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', COLOR_ESTADO[estado] ?? 'bg-gris-100 text-gris-600')}>{texto ?? estado}</span>
}
const filtroClase = entradaClase.replace('w-full ', '') + ' w-full sm:w-auto'
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

interface Lista { resumen: { total: number; mes: number; aceptados: number; por_revisar: number }; filas: FilaRegistro[]; hay_mas: boolean; estados: Record<string, string> }

export function Registro() {
  const navegar = useNavigate()
  const [buscar, setBuscar] = useState('')
  const [buscarYa, setBuscarYa] = useState('')
  const [estado, setEstado] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  useEffect(() => { const t = setTimeout(() => setBuscarYa(buscar), 300); return () => clearTimeout(t) }, [buscar])
  const filtros = new URLSearchParams(Object.entries({ buscar: buscarYa, estado, desde, hasta }).filter(([, v]) => v)).toString()
  const q = useQuery({ queryKey: ['registro', filtros], queryFn: () => api<Lista>('registro' + (filtros ? '?' + filtros : '')), placeholderData: keepPreviousData })
  const hayFiltros = !!(buscar || estado || desde || hasta)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Etiqueta>Todo lo que se ha presupuestado</Etiqueta>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Registro</h1>
        </div>
        <Boton variante="secundario" icono={<Download className="size-4" />} onClick={() => descargar('registro?formato=csv' + (filtros ? '&' + filtros : ''), `registro_presupuestos_${new Date().toISOString().slice(0, 10)}.csv`).catch((e) => toast.error(e.message))}>
          Descargar CSV
        </Boton>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([['Presupuestos', q.data?.resumen.total, 'azul'], ['Este mes', q.data?.resumen.mes, 'azul'], ['Aceptados', q.data?.resumen.aceptados, 'verde'], ['Por revisar', q.data?.resumen.por_revisar, 'amarillo']] as const).map(([t, v, c], i) => (
          <motion.div key={t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Tarjeta className="p-4">
              <div className={clsx('font-display text-3xl font-extrabold cifras', c === 'verde' ? 'text-verde' : c === 'amarillo' ? 'text-amarillo-600' : 'text-azul-600')}>{v ?? '—'}</div>
              <div className="mt-1 text-[13px] text-gris-500">{t}</div>
            </Tarjeta>
          </motion.div>
        ))}
      </div>

      <Tarjeta className="mt-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar cliente, NIF, número o pedido…" className={entradaClase + ' pl-10'} />
          </div>
          <select value={estado} onChange={(e) => setEstado(e.target.value)} className={filtroClase}>
            <option value="">Todos los estados</option>
            {Object.entries(q.data?.estados ?? {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={filtroClase + ' min-w-0 px-3'} title="Desde" aria-label="Desde" />
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={filtroClase + ' min-w-0 px-3'} title="Hasta" aria-label="Hasta" />
          </div>
          {hayFiltros && <Boton variante="suave" icono={<X className="size-4" />} onClick={() => { setBuscar(''); setEstado(''); setDesde(''); setHasta('') }}>Quitar filtros</Boton>}
        </div>
      </Tarjeta>

      <Tarjeta className={clsx('mt-4 overflow-hidden transition-opacity', q.isFetching && 'opacity-70')}>
        {q.isLoading ? <Cargando /> : q.error ? <div className="p-4"><Aviso>{(q.error as Error).message}</Aviso></div> : !q.data?.filas.length ? (
          <p className="p-6 text-sm text-gris-500">{hayFiltros ? 'No hay presupuestos con esos filtros.' : 'Todavía no hay ninguno.'}</p>
        ) : (
          <>
            <div className="hidden grid-cols-[150px_minmax(0,1fr)_110px_120px_110px_24px] gap-4 border-b border-gris-100 px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-gris-400 md:grid">
              <span>Número</span><span>Cliente y encargo</span><span>Fecha</span><span className="text-right">Total</span><span>Estado</span><span />
            </div>
            <ul className="divide-y divide-gris-100">
              {q.data.filas.map((f, i) => (
                <motion.li key={f.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 15) * 0.02 }}>
                  <button onClick={() => navegar('/registro/' + f.id)} className="group grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-5 py-3.5 text-left transition hover:bg-azul-50/50 md:grid-cols-[150px_minmax(0,1fr)_110px_120px_110px_24px] md:items-center">
                    <div className="font-display text-sm font-bold text-azul-700">{f.numero ?? 'Sin número'}{(f.n_versiones ?? 1) > 1 && <span className="ml-1.5 text-xs font-semibold text-gris-400">v{f.version}</span>}</div>
                    <div className="cifras text-right font-bold md:hidden">{eur(f.total)}</div>
                    <div className="col-span-2 min-w-0 md:col-span-1">
                      <div className="truncate text-sm font-semibold">{f.cliente_nombre || <span className="text-gris-400">Sin cliente</span>}</div>
                      <div className="truncate text-xs text-gris-500">{f.resumen || f.pedido}</div>
                    </div>
                    <div className="text-xs text-gris-500 md:text-sm">{fecha(f.fecha)}{f.usuario_nombre && <span className="md:hidden"> · {f.usuario_nombre}</span>}</div>
                    <div className="cifras hidden text-right font-bold md:block">{eur(f.total)}</div>
                    <div className="flex items-center gap-1.5 justify-self-end md:justify-self-start">
                      <ChipEstado estado={f.estado} texto={f.estado_texto} />
                      {f.n_pendientes > 0 && <span className="size-2 rounded-full bg-rojo" title={`${f.n_pendientes} pendientes de dato`} />}
                    </div>
                    <ChevronRight className="hidden size-4 text-gris-300 transition group-hover:translate-x-0.5 group-hover:text-azul-500 md:block" />
                  </button>
                </motion.li>
              ))}
            </ul>
            {q.data.hay_mas && <p className="border-t border-gris-100 px-5 py-3 text-xs text-gris-500">Se ven los 300 más recientes: usa los filtros o el CSV para el resto.</p>}
          </>
        )}
      </Tarjeta>
    </div>
  )
}

// ---------------------------------------------------------------- la ficha

export function FichaRegistro() {
  const { id = '' } = useParams()
  const cliente = useQueryClient()
  const q = useQuery({ queryKey: ['ficha', id], queryFn: () => api<{ versiones: FilaRegistro[]; eventos: EventoRegistro[]; estados_a_mano: string[] }>('registro/' + id) })
  const [texto, setTexto] = useState('')
  const recargar = () => { cliente.invalidateQueries({ queryKey: ['ficha', id] }); cliente.invalidateQueries({ queryKey: ['registro'] }) }
  const estado = useMutation({
    mutationFn: (e: string) => api(`registro/${id}/estado`, { metodo: 'POST', cuerpo: { estado: e } }),
    onSuccess: () => { toast.success('Estado cambiado'); recargar() },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido'),
  })
  const incidencia = useMutation({
    mutationFn: () => api(`registro/${id}/incidencias`, { metodo: 'POST', cuerpo: { texto } }),
    onSuccess: () => { toast.success('Incidencia apuntada'); setTexto(''); recargar() },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido'),
  })

  if (q.isLoading) return <Cargando />
  if (q.error || !q.data) return <Aviso>{(q.error as Error)?.message ?? 'No encuentro ese presupuesto.'}</Aviso>
  const V = q.data.versiones
  const U = V[V.length - 1]
  const ESTADOS: Record<string, string> = { borrador: 'Borrador', listo: 'Listo', enviado: 'Enviado', aceptado: 'Aceptado', rechazado: 'Rechazado', facturado: 'Facturado' }
  const cli = [U.cliente_nif, U.cliente_telefono, U.cliente_email, U.cliente_direccion].filter(Boolean)

  return (
    <div>
      <Link to="/registro" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 transition hover:text-azul-600"><ArrowLeft className="size-4" /> Registro</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <Tarjeta className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Etiqueta>Presupuesto</Etiqueta>
                <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">{U.numero ?? 'Sin número'}{U.version > 1 && <span className="ml-2 text-lg text-gris-400">v{U.version}</span>}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-2"><ChipEstado estado={U.estado} texto={U.estado_texto} />{U.linea && <span className="rounded-full bg-gris-100 px-2.5 py-1 text-xs font-semibold text-gris-600">{U.linea}</span>}{U.formato && <span className="rounded-full bg-gris-100 px-2.5 py-1 text-xs font-semibold text-gris-600">{U.formato}</span>}</div>
              </div>
              <div className="text-right">
                <div className="font-display text-3xl font-extrabold text-azul-600">{U.total !== null ? <NumeroAnimado valor={U.total} /> : '—'}</div>
                <div className="text-xs text-gris-500">{U.iva === null ? 'IVA pendiente' : 'IVA incluido'} · base {eur(U.base)}</div>
              </div>
            </div>
            <div className="mt-6 grid gap-6 border-t border-gris-100 pt-5 sm:grid-cols-2">
              <Dato titulo="Cliente"><b>{U.cliente_nombre || 'Sin nombre'}</b>{cli.map((c) => <div key={c} className="text-gris-500">{c}</div>)}</Dato>
              <Dato titulo="Hecho por">{V[0].usuario_nombre ?? 'Sin identificar'} · {fecha(V[0].fecha)}<div className="text-gris-500">{V.length > 1 ? `${V.length - 1} ${V.length === 2 ? 'modificación' : 'modificaciones'}` : 'Sin modificar'}</div></Dato>
            </div>
            {U.resumen && <Dato titulo="Encargo" className="mt-5">{U.resumen}</Dato>}
          </Tarjeta>

          <Tarjeta className="overflow-hidden">
            <div className="border-b border-gris-100 px-5 py-4 font-display font-bold">Versiones ({V.length})</div>
            <ul className="divide-y divide-gris-100">
              {[...V].reverse().map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                  <span className="grid size-9 place-items-center rounded-full bg-azul-50 font-display text-sm font-bold text-azul-700">v{v.version}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{v.tipo_version_texto}</div>
                    <div className="text-xs text-gris-500">{v.usuario_nombre ?? 'Sin identificar'} · {haceCuanto(v.fecha)}{v.n_pendientes > 0 && <span className="font-semibold text-rojo"> · {v.n_pendientes} pendiente{v.n_pendientes === 1 ? '' : 's'}</span>}</div>
                  </div>
                  <div className="cifras font-bold">{eur(v.total)}</div>
                  <div className="flex gap-1">
                    {v.id_interno && <Link to={'/presupuestos/' + v.id_interno} className="rounded-lg p-2 text-gris-500 transition hover:bg-azul-50 hover:text-azul-600" title="Ver"><FileText className="size-4" /></Link>}
                    {v.url_cliente && <a href={v.url_cliente} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-gris-500 transition hover:bg-azul-50 hover:text-azul-600" title="Versión del cliente"><ExternalLink className="size-4" /></a>}
                  </div>
                </li>
              ))}
            </ul>
          </Tarjeta>

          <Tarjeta className="p-5 sm:p-6">
            <div className="font-display font-bold">Historial</div>
            <ol className="relative mt-4 border-l-2 border-gris-100 pl-5">
              {q.data.eventos.map((e) => (
                <li key={e.id} className="relative pb-5 last:pb-0">
                  <span className={clsx('absolute -left-[27px] top-1 size-3 rounded-full ring-4 ring-white', e.tipo === 'incidencia' ? 'bg-amarillo-400' : e.tipo === 'error' || e.tipo === 'pendiente' ? 'bg-rojo' : e.tipo === 'estado' ? 'bg-celeste' : 'bg-azul-200')} />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={clsx('rounded-full px-2 py-0.5 font-bold', e.automatico ? 'bg-gris-100 text-gris-600' : 'bg-amarillo-100 text-amarillo-600')}>{e.tipo_texto}</span>
                    <span className="text-gris-400">v{e.version} · {e.usuario_nombre ?? 'sistema'} · {haceCuanto(e.fecha)}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-gris-600">{e.texto}</p>
                </li>
              ))}
            </ol>
          </Tarjeta>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
          <Tarjeta className="p-5">
            <Etiqueta>Estado</Etiqueta>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {q.data.estados_a_mano.map((e) => (
                <button key={e} disabled={estado.isPending} onClick={() => e !== U.estado && estado.mutate(e)}
                  className={clsx('rounded-xl border px-3 py-2.5 text-sm font-semibold transition', U.estado === e ? 'border-azul-500 bg-azul-500 text-white' : 'border-gris-200 hover:border-azul-200 hover:bg-azul-50')}>
                  {ESTADOS[e] ?? e}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-gris-500">El sistema pone «Borrador» o «Listo». Enviado, aceptado, rechazado y facturado los pones tú; queda en el historial con tu nombre.</p>
          </Tarjeta>
          <Tarjeta className="p-5">
            <Etiqueta>Apuntar incidencia</Etiqueta>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} className={entradaClase + ' mt-3 min-h-28 text-sm'} placeholder="Por ejemplo: el cliente pide cambiar la marca del split; visita el jueves…" />
            <Boton className="mt-3 w-full" disabled={!texto.trim()} cargando={incidencia.isPending} icono={<MessageSquarePlus className="size-4" />} onClick={() => incidencia.mutate()}>Apuntar</Boton>
          </Tarjeta>
        </div>
      </div>
    </div>
  )
}

function Dato({ titulo, children, className }: { titulo: string; children: ReactNode; className?: string }) {
  return <div className={className}><Etiqueta>{titulo}</Etiqueta><div className="mt-1.5 text-sm leading-relaxed">{children}</div></div>
}

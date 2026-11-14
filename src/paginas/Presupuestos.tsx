// PRESUPUESTOS — la lista de todos: resumen, búsqueda por número o cliente, filtro por estado con su contador, agrupados por día,
// y la posibilidad de borrar (uno a uno desde «más acciones», o todos los borradores).
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, CircleDollarSign, Clock, FileSearch, Home, MoreVertical, PencilLine, Plus, Search, ShieldCheck, Sun, Trash2, Wind, Zap, PlugZap, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Aviso, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { Confirmar } from '../componentes/Confirmar'
import { EstadoPresupuestoChip, nombreEstadoPresupuesto } from '../componentes/estados'
import { api, ErrorApi, ESTADOS_PRESUPUESTO, type ResumenPresupuesto } from '../lib/api'
import { eur } from '../lib/formato'
import { useSesion } from '../lib/sesion'

interface Lista { total: number; presupuestos: ResumenPresupuesto[]; conteos: Record<string, number>; importe_revision: number }

const iconoDeArea = (area: string | null): LucideIcon => {
  const a = (area ?? '').toLowerCase()
  if (a.includes('vehículo') || a.includes('vehiculo')) return PlugZap
  if (a.includes('climat')) return Wind
  if (a.includes('fotovolt')) return Sun
  if (a.includes('domót') || a.includes('domot')) return Home
  if (a.includes('segur') || a.includes('incendio')) return ShieldCheck
  return Zap
}

/** «2026-11-06 20:30:00» → día local («2026-11-06») y hora («20:30»). */
const partes = (s: string) => ({ dia: s.slice(0, 10), hora: s.slice(11, 16) })
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const ayer = () => { const d = new Date(Date.now() - 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const etiquetaDia = (dia: string) => {
  const largo = new Date(dia + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
  return dia === hoy() ? `Hoy · ${largo}` : dia === ayer() ? `Ayer · ${largo}` : largo.charAt(0).toUpperCase() + largo.slice(1)
}

export function Presupuestos() {
  const { usuario } = useSesion()
  const qc = useQueryClient()
  const [estado, setEstado] = useState('')
  const [texto, setTexto] = useState('')
  const [buscado, setBuscado] = useState('')
  const [aBorrar, setABorrar] = useState<ResumenPresupuesto | null>(null)
  const [borrandoBorradores, setBorrandoBorradores] = useState(false)

  // La búsqueda se lanza sola poco después de dejar de escribir
  useEffect(() => { const t = setTimeout(() => setBuscado(texto.trim()), 350); return () => clearTimeout(t) }, [texto])

  const q = useQuery({
    queryKey: ['presupuestos', 'lista', estado, buscado],
    queryFn: () => api<Lista>('presupuestos?limite=100' + (estado ? '&estado=' + estado : '') + (buscado ? '&q=' + encodeURIComponent(buscado) : '')),
    placeholderData: keepPreviousData,
  })

  const alFallar = (e: unknown) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido borrar.')
  const refrescar = () => qc.invalidateQueries({ queryKey: ['presupuestos'] })
  const borrar = useMutation({
    mutationFn: (id: number) => api('presupuestos/' + id, { metodo: 'DELETE' }),
    onSuccess: () => { toast.success('Presupuesto eliminado'); setABorrar(null); refrescar() },
    onError: alFallar,
  })
  const borrarBorradores = useMutation({
    mutationFn: () => api<{ eliminados: number }>('presupuestos?estado=BORRADOR', { metodo: 'DELETE' }),
    onSuccess: (r) => { toast.success(r.eliminados === 1 ? 'Se ha eliminado 1 borrador' : `Se han eliminado ${r.eliminados} borradores`); setBorrandoBorradores(false); refrescar() },
    onError: alFallar,
  })
  // Un técnico no puede borrar uno enviado o aceptado (la API también lo impide)
  const puedeBorrar = (p: ResumenPresupuesto) => usuario?.rol === 'admin' || (p.estado !== 'ENVIADO' && p.estado !== 'ACEPTADO')

  const conteos = q.data?.conteos ?? {}
  const sumaTodos = Object.values(conteos).reduce((a, b) => a + b, 0)
  const lista = q.data?.presupuestos ?? []
  const borradores = conteos.BORRADOR ?? 0
  const hoyDia = hoy()

  // Agrupados por día (la API ya los da del más nuevo al más antiguo)
  const grupos: { dia: string; filas: ResumenPresupuesto[] }[] = []
  for (const p of lista) {
    const dia = partes(p.created_at).dia
    if (grupos.length && grupos[grupos.length - 1].dia === dia) grupos[grupos.length - 1].filas.push(p)
    else grupos.push({ dia, filas: [p] })
  }

  return (
    <div className="flex flex-col gap-5 max-lg:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Etiqueta>Todos</Etiqueta>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Presupuestos</h1>
        </div>
        <Link to="/" className="inline-flex items-center gap-2 rounded-2xl bg-azul-500 px-5 py-3 text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgb(59_106_185/0.8)] transition hover:bg-azul-600 max-lg:hidden">
          <Plus className="size-[18px]" strokeWidth={2.4} /> Nuevo presupuesto
        </Link>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-[1fr_1fr_1.5fr] gap-2.5 sm:gap-3.5">
        {([
          [conteos.REVISION ?? 0, 'Por revisar', Clock, 'bg-amarillo-100 text-[#8a5a00]'],
          [borradores, 'Borradores sin terminar', PencilLine, 'bg-gris-100 text-gris-600'],
          [eur(q.data?.importe_revision ?? 0), 'En los presupuestos por revisar', CircleDollarSign, 'bg-azul-50 text-azul-600'],
        ] as const).map(([valor, texto, Icono, tono], i) => (
          <div key={texto} className={clsx('flex min-w-0 items-center gap-3.5 rounded-2xl border border-gris-200 bg-white px-3 py-3 sm:px-5 sm:py-4', i === 2 && 'col-span-1')}>
            <span className={clsx('grid size-9 shrink-0 place-items-center rounded-xl sm:size-[42px] max-sm:hidden', tono)}><Icono className="size-5" /></span>
            <div className="min-w-0">
              <div className="cifras truncate font-display text-lg font-extrabold leading-none sm:text-[26px]">{valor}</div>
              <div className="mt-1 text-xs leading-snug text-gris-600 sm:text-[13px]">{i === 2 ? <><span className="sm:hidden">Por revisar</span><span className="max-sm:hidden">{texto}</span></> : texto}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Buscar y filtrar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-72 lg:max-w-[420px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-gris-400" />
          <label htmlFor="buscar-presupuestos" className="sr-only">Buscar presupuestos</label>
          <input id="buscar-presupuestos" type="search" className={entradaClase + ' !rounded-2xl !py-3 pl-11 text-sm'} placeholder="Buscar por número, cliente o teléfono" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <div className="-mx-4 flex max-w-full items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {['', ...ESTADOS_PRESUPUESTO].map((e) => {
            const n = e ? conteos[e] ?? 0 : sumaTodos
            return (
              <button key={e || 'todos'} type="button" onClick={() => setEstado(e)}
                className={clsx('inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition', estado === e ? 'border-azul-500 bg-azul-500 text-white' : n === 0 && e ? 'border-gris-200 bg-white text-gris-400 hover:border-azul-200' : 'border-gris-200 bg-white text-gris-600 hover:border-azul-200')}>
                {e ? nombreEstadoPresupuesto(e) : 'Todos'}
                <span className={clsx('text-xs font-bold', estado === e ? 'opacity-80' : 'opacity-70')}>{n}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Lista */}
      <Tarjeta className="overflow-hidden">
        <div className="flex items-center gap-4 border-b border-gris-100 bg-gris-50/70 px-6 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-gris-500 max-sm:hidden">
          <span className="flex-1">Presupuesto</span><span className="w-32">Estado</span><span className="w-24">Fecha</span><span className="w-32 text-right">Total</span><span className="w-[4.5rem]" />
        </div>
        {q.isLoading && <Cargando />}
        {q.error && <div className="p-4"><Aviso>{(q.error as Error).message}</Aviso></div>}
        {q.data && lista.length === 0 && (
          <div className="grid place-items-center gap-2 p-12 text-center text-gris-500"><FileSearch className="size-8 text-gris-300" />
            {buscado ? <>Ningún presupuesto encaja con «{buscado}».</> : <>No hay presupuestos {estado ? 'en este estado' : 'todavía'}.</>}
          </div>
        )}
        <div className={clsx(q.isFetching && !q.isLoading && 'opacity-70 transition-opacity')}>
          {grupos.map((g) => (
            <section key={g.dia}>
              <h2 className="border-b border-gris-100 bg-azul-50/60 px-4 py-2 text-xs font-bold text-azul-600 sm:px-6">{etiquetaDia(g.dia)}</h2>
              <ul className="divide-y divide-gris-100">
                <AnimatePresence initial={false}>
                  {g.filas.map((p) => {
                    const Icono = iconoDeArea(p.grupo_principal)
                    const borrador = p.estado === 'BORRADOR'
                    const { dia, hora } = partes(p.created_at)
                    return (
                      <motion.li key={p.id} layout exit={{ opacity: 0, x: 40 }} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={clsx('flex items-center transition hover:bg-azul-50/40', borrador && 'bg-gris-50/60')}>
                        <Link to={'/presupuestos/' + p.id} className="group flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 sm:gap-4 sm:pl-6">
                          <span className={clsx('grid size-9 shrink-0 place-items-center rounded-xl sm:size-10', borrador ? 'bg-gris-100 text-gris-600' : 'bg-azul-50 text-azul-600')}><Icono className="size-5" /></span>
                          <div className="min-w-0 flex-1">
                            <div className="whitespace-nowrap font-bold">{p.numero}</div>
                            <div className="truncate text-[13px] text-gris-500">{p.grupo_principal ?? 'Sin área'} · {p.cliente ? p.cliente : <em>Sin nombre de cliente</em>}</div>
                            <div className="mt-1.5 sm:hidden"><EstadoPresupuestoChip estado={p.estado} /></div>
                          </div>
                          <div className="w-32 shrink-0 max-sm:hidden"><EstadoPresupuestoChip estado={p.estado} /></div>
                          <div className="w-24 shrink-0 text-[13px] text-gris-600 max-sm:hidden">{dia === hoyDia ? `Hoy, ${hora}` : hora}</div>
                          <div className="cifras shrink-0 whitespace-nowrap text-right font-bold sm:w-32 sm:text-base">
                            {Number(p.total) > 0 ? eur(p.total) : <span className="font-semibold text-gris-500">Sin calcular</span>}
                            {borrador && <div className="mt-1 text-xs font-bold text-azul-600 sm:hidden">Continuar →</div>}
                          </div>
                          <ChevronRight className="hidden size-4 shrink-0 text-gris-300 transition group-hover:translate-x-0.5 group-hover:text-azul-500 sm:block" />
                        </Link>
                        <div className="px-1.5 sm:px-3">
                          {puedeBorrar(p) && <MenuFila alEliminar={() => setABorrar(p)} />}
                        </div>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
        {q.data && lista.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gris-100 bg-gris-50/70 px-4 py-3 text-[13px] text-gris-600 sm:px-6">
            <span>{q.data.total > lista.length ? `Se enseñan los últimos ${lista.length} de ${q.data.total}` : `Mostrando ${lista.length} ${lista.length === 1 ? 'presupuesto' : 'presupuestos'}`}</span>
            {borradores > 0 && (
              <button type="button" onClick={() => setBorrandoBorradores(true)} className="inline-flex items-center gap-1.5 py-1 font-semibold text-[#b03a1f] hover:underline">
                <Trash2 className="size-4" /> Borrar {borradores === 1 ? 'el borrador' : `los ${borradores} borradores`}
              </button>
            )}
          </div>
        )}
      </Tarjeta>

      {/* Móvil: botón flotante */}
      <Link to="/" aria-label="Nuevo presupuesto" className="fixed bottom-24 right-4 z-20 inline-flex items-center gap-2 rounded-2xl bg-azul-500 px-5 py-3.5 text-[15px] font-bold text-white shadow-[0_12px_26px_-10px_rgb(59_106_185/0.85)] lg:hidden">
        <Plus className="size-[18px]" strokeWidth={2.4} /> Nuevo
      </Link>

      <Confirmar abierto={!!aBorrar} titulo="¿Eliminar este presupuesto?" icono={<Trash2 className="size-6" />} tono="peligro" textoConfirmar="Sí, eliminar" cargando={borrar.isPending}
        alCancelar={() => setABorrar(null)} alConfirmar={() => aBorrar && borrar.mutate(aBorrar.id)}>
        <p>Se borrará <strong>{aBorrar?.numero}</strong> con todas sus líneas.</p>
        <p className="mt-2 font-semibold text-gris-600">No se puede deshacer.</p>
      </Confirmar>
      <Confirmar abierto={borrandoBorradores} titulo="¿Borrar todos los borradores?" icono={<Trash2 className="size-6" />} tono="peligro" textoConfirmar="Sí, borrarlos" cargando={borrarBorradores.isPending}
        alCancelar={() => setBorrandoBorradores(false)} alConfirmar={() => borrarBorradores.mutate()}>
        <p>Se borran los {borradores} borradores sin terminar.</p>
        <p className="mt-2 font-semibold text-gris-600">No se puede deshacer. Los presupuestos ya calculados no se tocan.</p>
      </Confirmar>
    </div>
  )
}

/** «Más acciones» de cada fila: por ahora, eliminar (así no se borra sin querer con un solo clic). */
function MenuFila({ alEliminar }: { alEliminar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false) }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierto])
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setAbierto(!abierto)} aria-label="Más acciones" aria-expanded={abierto} className="grid size-9 place-items-center rounded-xl text-gris-500 transition hover:bg-gris-100 hover:text-tinta">
        <MoreVertical className="size-[18px]" />
      </button>
      {abierto && (
        <div className="absolute right-0 top-10 z-20 w-48 overflow-hidden rounded-xl border border-gris-200 bg-white py-1 shadow-flota">
          <button type="button" onClick={() => { setAbierto(false); alEliminar() }} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-[#b03a1f] hover:bg-rojo-50">
            <Trash2 className="size-4" /> Eliminar presupuesto
          </button>
        </div>
      )}
    </div>
  )
}

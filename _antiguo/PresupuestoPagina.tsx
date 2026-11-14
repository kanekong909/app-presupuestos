// EL PRESUPUESTO — la cabecera con el total (que «cuenta»), las acciones (ver interno, enviar al cliente, editar)
// y el desglose: mano de obra, material, lo que falta y las notas.
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, Check, Copy, ExternalLink, FileText, Info, Package, PencilLine, RefreshCw, Send, Tag, Wrench } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { NumeroAnimado } from '../componentes/NumeroAnimado'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, apiTexto, ErrorApi, type LineaMaterial, type LineaMO, type Presupuesto, type Trabajo } from '../lib/api'
import { eur } from '../lib/formato'

const ESTADOS: Record<string, string> = { generando: 'Sin terminar', borrador: 'Borrador', listo: 'Listo', enviado: 'Enviado', aceptado: 'Aceptado', rechazado: 'Rechazado', facturado: 'Facturado', error: 'Error' }
const texto = (x: unknown) => (typeof x === 'string' ? x : JSON.stringify(x))
const nf = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: 2 }))

export function PresupuestoPagina() {
  const { id = '' } = useParams()
  const q = useQuery({ queryKey: ['presupuesto', id], queryFn: () => api<{ presupuesto: Presupuesto }>('presupuestos/' + id).then((r) => r.presupuesto) })
  const [pestana, setPestana] = useState<'desglose' | 'avisos' | 'pedido'>('desglose')

  if (q.isLoading) return <Cargando texto="Abriendo el presupuesto…" />
  if (q.error || !q.data) return <Aviso>{(q.error as Error)?.message ?? 'No encuentro este presupuesto.'}</Aviso>
  const p = q.data
  const d = p.datos
  const avisos = (d.avisos ?? []).map((x) => ({ tipo: 'aviso' as const, t: texto(x) }))
  const pendientes = (d.pendientes ?? []).length

  return (
    <div>
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 transition hover:text-azul-600"><ArrowLeft className="size-4" /> Nuevo presupuesto</Link>

      {/* --- cabecera --- */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="plano-oscuro relative mt-4 overflow-hidden rounded-3xl p-6 text-white shadow-flota sm:p-9">
        <motion.div className="absolute -right-16 -top-16 size-56 rounded-full bg-amarillo-400/20 blur-3xl" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 5, repeat: Infinity }} />
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {p.numero && <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-amarillo-300 ring-1 ring-white/15">{p.numero}{p.version && p.version > 1 ? ` · v${p.version}` : ''}</span>}
              {p.estado && <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-azul-100 ring-1 ring-white/10">{ESTADOS[p.estado] ?? p.estado}</span>}
              {d.cerrado && !pendientes ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-verde/25 px-3 py-1 text-xs font-semibold text-green-200"><Check className="size-3.5" /> Cerrado</span>
              ) : (
                <button onClick={() => document.getElementById('pendientes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="inline-flex items-center gap-1 rounded-full bg-amarillo-400/20 px-3 py-1 text-xs font-semibold text-amarillo-300 ring-1 ring-amarillo-400/30 transition hover:bg-amarillo-400/30">
                  <AlertTriangle className="size-3.5" /> {pendientes ? `${pendientes} pendiente${pendientes === 1 ? '' : 's'} de dato · resolver` : 'Revisar'}
                </button>
              )}
            </div>
            <h1 className="mt-4 line-clamp-3 max-w-2xl font-display text-xl font-extrabold leading-snug sm:text-2xl" title={d.resumen_encargo || p.pedido || ""}>{d.resumen_encargo || p.pedido}</h1>
            {p.edicion && <p className="mt-2 text-sm text-azul-100/70">Versión editada a mano.</p>}
          </div>
          <div className="lg:text-right">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-azul-200">Total con IVA</div>
            <div className="mt-1 font-display text-5xl font-extrabold tracking-tight sm:text-6xl"><NumeroAnimado valor={d.total} /></div>
          </div>
        </div>
        <div className="relative mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-4">
          {[['Mano de obra', d.suma_partidas], ['Material', d.suma_material], ['Base', d.base], [`IVA ${Math.round((d.tipo_iva ?? 0) * 100)} %`, d.iva]].map(([t, v]) => (
            <div key={t as string} className="bg-azul-900/60 px-4 py-3.5">
              <div className="text-xs text-azul-200">{t}</div>
              <div className="cifras mt-0.5 text-lg font-bold">{v === null ? 'Pendiente' : eur(v as number)}</div>
            </div>
          ))}
        </div>
      </motion.div>

      <Acciones p={p} />
      {p.pendientes_detalle.length > 0 && <Pendientes p={p} />}

      {/* --- pestañas --- */}
      <div className="mt-8 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gris-200">
        {([['desglose', 'Desglose'], ['avisos', `Avisos y notas${avisos.length ? ` (${avisos.length})` : ''}`], ['pedido', 'Pedido']] as const).map(([k, t]) => (
          <button key={k} onClick={() => setPestana(k)} className={clsx('relative whitespace-nowrap px-4 py-3 text-sm font-semibold transition-colors', pestana === k ? 'text-azul-700' : 'text-gris-500 hover:text-tinta')}>
            {t}
            {pestana === k && <motion.span layoutId="pestana-pres" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-azul-500" />}
          </button>
        ))}
      </div>

      <motion.div key={pestana} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mt-6">
        {pestana === 'desglose' && (
          <div className="grid gap-6">
            <Seccion icono={<Wrench className="size-4" />} titulo="Mano de obra" total={d.suma_partidas}>
              {d.mano_obra.map((x, i) => <FilaMO key={i} x={x} />)}
            </Seccion>
            <Seccion icono={<Package className="size-4" />} titulo="Material" total={d.suma_material}>
              {d.material.length ? d.material.map((m, i) => <FilaMaterial key={i} m={m} />) : <p className="px-5 py-4 text-sm text-gris-500">Sin material.</p>}
            </Seccion>
          </div>
        )}
        {pestana === 'avisos' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta className="p-5 sm:p-6">
              <Etiqueta>Avisos para revisar</Etiqueta>
              {avisos.length ? (
                <ul className="mt-3 flex flex-col gap-2.5">
                  {avisos.map((a, i) => (
                    <li key={i} className="flex gap-3 rounded-xl bg-amarillo-100/70 p-3 text-sm text-tinta">
                      <Info className="mt-0.5 size-4 shrink-0 text-amarillo-600" />
                      <span>{a.t}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 flex items-center gap-2 text-sm text-verde"><Check className="size-4" /> Sin avisos.</p>}
            </Tarjeta>
            <Tarjeta className="p-5 sm:p-6">
              <Etiqueta>Notas para el cliente</Etiqueta>
              {p.notas_cliente.length ? (
                <ul className="mt-3 flex flex-col gap-3">
                  {p.notas_cliente.map((n, i) => (
                    <li key={i} className="border-l-2 border-azul-200 pl-3">
                      <div className="text-xs font-semibold uppercase tracking-wide text-azul-600">{n.titulo || n.tipo}</div>
                      <p className="mt-0.5 text-sm leading-relaxed text-gris-600">{n.texto}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-sm text-gris-500">Sin notas.</p>}
              {!!d.no_incluye?.length && (
                <>
                  <Etiqueta className="mt-6 block">No incluye</Etiqueta>
                  <ul className="mt-2 list-inside list-disc text-sm text-gris-600">{d.no_incluye.map((t) => <li key={t}>{t}</li>)}</ul>
                </>
              )}
            </Tarjeta>
          </div>
        )}
        {pestana === 'pedido' && (
          <div className="grid gap-6">
          <Pendientes p={p} soloNota />
          <Tarjeta className="p-5 sm:p-6">
            <Etiqueta>Lo que se pidió</Etiqueta>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{p.pedido}</p>
            {Object.keys(p.datos_formulario ?? {}).length > 0 && (
              <>
                <Etiqueta className="mt-6 block">Datos</Etiqueta>
                <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {Object.entries(p.datos_formulario).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-gris-100 py-1.5"><dt className="text-gris-500">{k.replace(/_/g, ' ')}</dt><dd className="cifras text-right font-semibold">{texto(v)}</dd></div>
                  ))}
                </dl>
              </>
            )}
          </Tarjeta>
          </div>
        )}
      </motion.div>
    </div>
  )
}

/** Ver el interno, mandar el del cliente y editar. */
/** «potencia_inversor_kw» → «Potencia inversor» y su unidad (kW). */
function nombreCampo(c: string): { nombre: string; unidad: string } {
  const unidades: Record<string, string> = { kw: 'kW', kwh: 'kWh', w: 'W', m: 'm', m2: 'm²', ml: 'm', mm: 'mm', ud: 'ud', uds: 'ud' }
  const partes = c.split('_')
  let unidad = ''
  if (partes.length > 1 && unidades[partes[partes.length - 1]]) unidad = unidades[partes.pop()!]
  const nombre = partes.join(' ').replace(/^num /, 'número de ').replace(/^n /, 'número de ')
  return { nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), unidad }
}

/**
 * LO QUE FALTA — cada PENDIENTE DE DATO con su solución: un dato que se escribe aquí, un precio que se pone en el editor,
 * o una instrucción para la IA. «Recalcular» rehace el presupuesto (mismo número, versión siguiente), como las preguntas.
 */
function Pendientes({ p, soloNota = false }: { p: Presupuesto; soloNota?: boolean }) {
  const navegar = useNavigate()
  const [valores, setValores] = useState<Record<string, string>>({})
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const lista = soloNota ? [] : p.pendientes_detalle
  const campos = lista.flatMap((x) => x.campos).filter((c, i, a) => a.findIndex((o) => o.campo === c.campo) === i)
  const hay = Object.values(valores).some((v) => v.trim()) || nota.trim() !== ''
  const recalcular = useMutation({
    mutationFn: () => api<{ trabajo: Trabajo }>(`presupuestos/${p.id}/completar`, { metodo: 'POST', cuerpo: { datos: valores, nota } }),
    onSuccess: (r) => navegar('/trabajos/' + r.trabajo.id),
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido recalcular.'),
  })
  const icono = { dato: <Tag className="mt-0.5 size-4 shrink-0" />, precio: <PencilLine className="mt-0.5 size-4 shrink-0" />, otro: <AlertTriangle className="mt-0.5 size-4 shrink-0" /> }

  return (
    <div id={soloNota ? undefined : 'pendientes'} className="scroll-mt-6">
      <Tarjeta className={clsx('p-5 sm:p-7', !soloNota && 'mt-6 border-amarillo-300 ring-4 ring-amarillo-100/70')}>
        {!soloNota && (
          <>
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amarillo-100 text-amarillo-600"><AlertTriangle className="size-5" /></span>
              <div>
                <h2 className="font-display text-lg font-bold">Para cerrarlo falta{lista.length === 1 ? '' : 'n'} {lista.length} {lista.length === 1 ? 'cosa' : 'cosas'}</h2>
                <p className="text-sm text-gris-500">Mientras esté pendiente, el total no lo incluye y el del cliente sale como borrador.</p>
              </div>
            </div>
            <ul className="mt-5 flex flex-col gap-2.5">
              {lista.map((x, i) => (
                <li key={i} className={clsx('flex flex-wrap items-start gap-3 rounded-xl p-3 text-sm', x.tipo === 'dato' ? 'bg-azul-50 text-azul-800' : x.tipo === 'precio' ? 'bg-rojo-50 text-rojo' : 'bg-gris-50 text-gris-600')}>
                  {icono[x.tipo]}
                  <span className="min-w-0 flex-1">{x.texto}</span>
                  {x.tipo === 'precio' && <Link to={`/presupuestos/${p.id}/editar`} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-rojo shadow-sm hover:bg-rojo-50">Ponerle precio</Link>}
                </li>
              ))}
            </ul>
          </>
        )}

        {campos.length > 0 && (
          <div className="mt-6">
            <Etiqueta>Escribe lo que sepas</Etiqueta>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {campos.map((c) => {
                const n = nombreCampo(c.campo)
                return (
                  <label key={c.campo} className="block">
                    <span className="text-sm font-semibold">{n.nombre}</span>
                    <div className="relative mt-1.5">
                      <input value={valores[c.campo] ?? ''} onChange={(e) => setValores({ ...valores, [c.campo]: e.target.value })} inputMode={c.numero ? 'decimal' : 'text'}
                        className={entradaClase + (c.numero ? ' cifras' : '') + (n.unidad ? ' pr-14' : '')} placeholder={c.numero ? 'Número' : ''} />
                      {n.unidad && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm font-semibold text-gris-400">{n.unidad}</span>}
                    </div>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        <div className={clsx(!soloNota && 'mt-6')}>
          <Etiqueta>{soloNota ? 'Añadir un dato o una instrucción y recalcular' : 'Algo más (opcional)'}</Etiqueta>
          <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={2000} className={entradaClase + ' mt-2 min-h-20 text-sm'}
            placeholder="Por ejemplo: el inversor es de 6 kW · la cubierta es de teja · nota clim: usa material de OBRAMAT" />
        </div>
        {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
        <Boton className="mt-4" disabled={!hay} cargando={recalcular.isPending} icono={<RefreshCw className="size-4" />} onClick={() => { setError(''); recalcular.mutate() }}>
          Recalcular con estos datos
        </Boton>
        <p className="mt-2 text-xs text-gris-500">Se hace una versión nueva con el mismo número. Si editaste precios a mano en esta versión, al recalcular se rehacen desde el pedido.</p>
      </Tarjeta>
    </div>
  )
}

function Acciones({ p }: { p: Presupuesto }) {
  const [abriendo, setAbriendo] = useState(false)
  async function verInterno() {
    // El interno pide sesión: se trae con el token y se abre en una pestaña nueva
    const ventana = window.open('', '_blank')
    setAbriendo(true)
    try {
      const html = await apiTexto(`presupuestos/${p.id}/html?version=interno`)
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
      if (ventana) ventana.location.href = url
      else window.location.href = url
    } catch (e) {
      ventana?.close()
      toast.error((e as Error).message)
    } finally {
      setAbriendo(false)
    }
  }
  async function copiar() {
    if (!p.url_cliente) return
    await navigator.clipboard.writeText(p.url_cliente)
    toast.success('Enlace del cliente copiado')
  }
  const whatsapp = p.url_cliente ? 'https://wa.me/?text=' + encodeURIComponent(`Hola, te envío el presupuesto${p.numero ? ' ' + p.numero : ''} de CLIM ELÉCTRICOS: ${p.url_cliente}`) : null

  return (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <Boton variante="secundario" cargando={abriendo} icono={<FileText className="size-4" />} onClick={verInterno}>Ver interno</Boton>
      {p.url_cliente && <a href={p.url_cliente} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-gris-200 bg-white px-5 py-3 text-[15px] font-semibold transition hover:border-azul-200 hover:bg-azul-50"><ExternalLink className="size-4" /> Ver cliente</a>}
      {p.url_cliente && <Boton variante="secundario" icono={<Copy className="size-4" />} onClick={copiar}>Copiar enlace</Boton>}
      {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1f9d55] px-5 py-3 text-[15px] font-semibold text-white transition hover:brightness-110"><Send className="size-4" /> WhatsApp</a>}
      <Link to={`/presupuestos/${p.id}/editar`} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-azul-500 px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-azul-600 sm:col-span-1 sm:ml-auto"><PencilLine className="size-4" /> Editar</Link>
    </div>
  )
}

function Seccion({ icono, titulo, total, children }: { icono: ReactNode; titulo: string; total: number; children: ReactNode }) {
  return (
    <Tarjeta className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-gris-100 px-5 py-4">
        <div className="flex items-center gap-2 font-display font-bold"><span className="grid size-7 place-items-center rounded-lg bg-azul-50 text-azul-600">{icono}</span>{titulo}</div>
        <div className="cifras font-bold">{eur(total)}</div>
      </div>
      <div className="divide-y divide-gris-100">{children}</div>
    </Tarjeta>
  )
}

function FilaMO({ x }: { x: LineaMO }) {
  const pendiente = x.estado === 'pendiente' || x.estado === 'no_existe'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_120px_110px]">
      <div className="min-w-0">
        <div className="font-medium">{x.nombre}</div>
        <div className="text-xs text-gris-400">{x.codigo}{x.editado && <span className="ml-2 font-semibold text-amarillo-600">puesto a mano</span>}</div>
      </div>
      <div className="cifras hidden text-right text-sm text-gris-500 sm:block">{nf(x.cantidad)} {x.unidad} × {pendiente ? '—' : eur(x.precio)}</div>
      <div className="cifras row-span-2 text-right font-semibold sm:row-span-1">{pendiente ? <span className="rounded-md bg-rojo-50 px-2 py-0.5 text-xs font-bold text-rojo">PENDIENTE</span> : eur(x.importe ?? null)}</div>
      <div className="cifras text-xs text-gris-500 sm:hidden">{nf(x.cantidad)} {x.unidad} × {pendiente ? '—' : eur(x.precio)}</div>
    </div>
  )
}

function FilaMaterial({ m }: { m: LineaMaterial }) {
  const sinPrecio = m.importe === null || m.importe === undefined
  const sugerido = m.sugerido_clim || m.origen === 'Sugerido por CLIM'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_120px_110px]">
      <div className="min-w-0">
        <div className="font-medium">{m.descripcion || m.referencia}</div>
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-gris-400">
          <span>{[m.referencia, m.proveedor].filter(Boolean).join(' · ')}</span>
          {sugerido && <span className="rounded bg-amarillo-100 px-1.5 py-px font-semibold text-amarillo-600">Sugerido por CLIM</span>}
          {m.editado && <span className="font-semibold text-amarillo-600">puesto a mano</span>}
        </div>
      </div>
      <div className="cifras hidden text-right text-sm text-gris-500 sm:block">{nf(m.cantidad_total)} × {sinPrecio ? '—' : eur(m.precio_venta)}</div>
      <div className="cifras row-span-2 text-right font-semibold sm:row-span-1">{sinPrecio ? <span className="rounded-md bg-rojo-50 px-2 py-0.5 text-xs font-bold text-rojo">PENDIENTE</span> : eur(m.importe)}</div>
      <div className="cifras text-xs text-gris-500 sm:hidden">{nf(m.cantidad_total)} × {sinPrecio ? '—' : eur(m.precio_venta)}</div>
    </div>
  )
}

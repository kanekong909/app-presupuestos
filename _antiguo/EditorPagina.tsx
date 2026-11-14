// EDITOR — cambiar cantidades, precios y textos, quitar filas y retocar las notas, con los totales al momento.
// Al guardar se crea una VERSIÓN NUEVA (mismo número, v2, v3…); la de antes no se toca.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Info, Package, Plus, RotateCcw, Save, Trash2, Wrench } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { NumeroAnimado } from '../componentes/NumeroAnimado'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, ErrorApi, type Edicion, type Trabajo } from '../lib/api'
import { eur } from '../lib/formato'

/** «12,5» → 12.5 · vacío → null · otra cosa → NaN (número no válido) */
function leer(v: string): number | null {
  const s = v.trim().replace(/\s/g, '')
  if (!s) return null
  const x = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(x) && x >= 0 ? x : NaN
}
const fmt = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

interface Fila { i: number; nombre: string; cantidad: string; precio: string; quitar: boolean; original: { nombre: string; cantidad: string; precio: string; importe: number | null; precioNull: boolean } }
interface Nota { id: string; tipo: string; titulo: string; texto: string; quitar: boolean }

export function EditorPagina() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const q = useQuery({ queryKey: ['edicion', id], queryFn: () => api<{ edicion: Edicion }>(`presupuestos/${id}/edicion`).then((r) => r.edicion) })
  const [mo, setMo] = useState<Fila[]>([])
  const [mat, setMat] = useState<Fila[]>([])
  const [notas, setNotas] = useState<Nota[]>([])
  const [noinc, setNoinc] = useState<{ texto: string; quitar: boolean }[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    const e = q.data
    if (!e) return
    const fila = (i: number, nombre: string, cantidad: number | null, precio: number | null, importe: number | null): Fila => {
      const o = { nombre, cantidad: fmt(cantidad), precio: fmt(precio), importe, precioNull: precio === null }
      return { i, nombre, cantidad: o.cantidad, precio: o.precio, quitar: false, original: o }
    }
    setMo(e.servicios.map((x) => fila(x.i, x.nombre, x.cantidad, x.precio, x.importe)))
    setMat(e.material.map((m) => fila(m.i, m.descripcion, m.cantidad, m.precio, m.importe)))
    setNotas(e.notas.map((n) => ({ ...n, quitar: false })))
    setNoinc(e.no_incluye.map((t) => ({ texto: t, quitar: false })))
  }, [q.data])

  /** El importe de una fila: si no la has tocado, el del motor (mínimos incluidos); si la tocas, cantidad × precio. */
  const importe = (f: Fila): number | null | 'mal' => {
    const c = leer(f.cantidad), p = leer(f.precio)
    if (Number.isNaN(c) || Number.isNaN(p)) return 'mal'
    const igual = f.cantidad === f.original.cantidad && f.precio === f.original.precio
    if (igual && !f.original.precioNull) return f.original.importe
    return c === null || p === null ? null : r2(c * p)
  }
  const totales = useMemo(() => {
    let moT = 0, matT = 0, falta = 0, malos = 0
    for (const [lista, sumar] of [[mo, (x: number) => (moT += x)], [mat, (x: number) => (matT += x)]] as const) {
      for (const f of lista) {
        if (f.quitar) continue
        const imp = importe(f)
        if (imp === 'mal') malos++
        else if (imp === null) falta++
        else sumar(imp)
      }
    }
    const base = r2(moT + matT)
    const tipo = q.data?.tipo_iva ?? null
    const iva = tipo === null ? null : r2(base * tipo)
    return { mo: r2(moT), mat: r2(matT), base, iva, total: r2(base + (iva ?? 0)), falta, malos }
  }, [mo, mat, q.data])

  const guardar = useMutation({
    mutationFn: () => {
      const filas = (l: Fila[], campo: 'nombre' | 'descripcion') => l.map((f) => ({ i: f.i, quitar: f.quitar, [campo]: f.nombre, cantidad: leer(f.cantidad), precio: leer(f.precio) }))
      return api<{ trabajo: Trabajo }>(`presupuestos/${id}/edicion`, { metodo: 'POST', cuerpo: { cambios: {
        servicios: filas(mo, 'nombre'), material: filas(mat, 'descripcion'),
        notas: notas.filter((n) => !n.quitar && n.texto.trim()).map((n) => ({ id: n.id, tipo: n.tipo, titulo: n.titulo, texto: n.texto.trim() })),
        no_incluye: noinc.filter((n) => !n.quitar && n.texto.trim()).map((n) => n.texto.trim()),
      } } })
    },
    onSuccess: (r) => navegar('/trabajos/' + r.trabajo.id),
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido guardar.'),
  })

  if (q.isLoading) return <Cargando texto="Abriendo el editor…" />
  if (q.error || !q.data) return <Aviso>{(q.error as Error)?.message ?? 'Este presupuesto no se puede editar.'}</Aviso>
  const e = q.data
  const cambiada = (f: Fila) => f.quitar || f.nombre !== f.original.nombre || f.cantidad !== f.original.cantidad || f.precio !== f.original.precio
  const nCambios = mo.filter(cambiada).length + mat.filter(cambiada).length

  return (
    <div className="pb-40">
      <Link to={'/presupuestos/' + id} className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 transition hover:text-azul-600"><ArrowLeft className="size-4" /> El presupuesto</Link>
      <div className="mt-4">
        <Etiqueta>Editar</Etiqueta>
        <h1 className="mt-1 line-clamp-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{e.resumen}</h1>
      </div>
      <div className="mt-4 flex gap-3 rounded-2xl border border-amarillo-300 bg-amarillo-100/60 p-4 text-sm leading-relaxed">
        <Info className="mt-0.5 size-4 shrink-0 text-amarillo-600" />
        <p>Al guardar se crea una <b>versión nueva</b> (mismo número, versión siguiente). La de ahora no se toca. Si después recalculas con preguntas, el presupuesto se rehace desde el pedido y <b>estos cambios a mano se pierden</b>.</p>
      </div>

      <Bloque icono={<Wrench className="size-4" />} titulo="Mano de obra" total={totales.mo}>
        {mo.map((f, k) => <FilaEditable key={f.i} f={f} unidad={e.servicios[k]?.unidad} detalle={e.servicios[k]?.codigo} importe={importe(f)} cambiar={(n) => setMo(mo.map((x, j) => (j === k ? n : x)))} />)}
      </Bloque>
      <Bloque icono={<Package className="size-4" />} titulo="Material" total={totales.mat}>
        {mat.length ? mat.map((f, k) => (
          <FilaEditable key={f.i} f={f} detalle={[e.material[k]?.referencia, e.material[k]?.proveedor].filter(Boolean).join(' · ') + (e.material[k]?.sug ? ' · Sugerido por CLIM' : '')}
            importe={importe(f)} cambiar={(n) => setMat(mat.map((x, j) => (j === k ? n : x)))} />
        )) : <p className="px-5 py-4 text-sm text-gris-500">Sin material.</p>}
      </Bloque>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-5 sm:p-6">
          <Etiqueta>Notas para el cliente</Etiqueta>
          <div className="mt-3 flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {notas.map((n, k) => (
                <motion.div key={k} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={clsx('rounded-xl border border-gris-200 p-3', n.quitar && 'opacity-50')}>
                  <div className="flex items-center gap-2">
                    <select value={n.tipo} onChange={(ev) => setNotas(notas.map((x, j) => (j === k ? { ...x, tipo: ev.target.value } : x)))} className="rounded-lg border border-gris-200 bg-white px-2 py-1.5 text-sm font-semibold">
                      {Object.entries(e.tipos_nota).map(([t, v]) => <option key={t} value={t}>{v}</option>)}
                    </select>
                    <button type="button" onClick={() => setNotas(notas.map((x, j) => (j === k ? { ...x, quitar: !x.quitar } : x)))} className="ml-auto rounded-lg p-2 text-gris-400 hover:bg-rojo-50 hover:text-rojo" title={n.quitar ? 'Volver a poner' : 'Quitar'}>
                      {n.quitar ? <RotateCcw className="size-4" /> : <Trash2 className="size-4" />}
                    </button>
                  </div>
                  <textarea value={n.texto} onChange={(ev) => setNotas(notas.map((x, j) => (j === k ? { ...x, texto: ev.target.value } : x)))} className={entradaClase + ' mt-2 min-h-20 text-sm' + (n.quitar ? ' line-through' : '')} />
                </motion.div>
              ))}
            </AnimatePresence>
            <Boton variante="secundario" icono={<Plus className="size-4" />} onClick={() => setNotas([...notas, { id: '', tipo: 'nota', titulo: '', texto: '', quitar: false }])}>Añadir nota</Boton>
          </div>
        </Tarjeta>
        <Tarjeta className="p-5 sm:p-6">
          <Etiqueta>«No incluye»</Etiqueta>
          <div className="mt-3 flex flex-col gap-2">
            {noinc.map((n, k) => (
              <div key={k} className="flex items-center gap-2">
                <input value={n.texto} onChange={(ev) => setNoinc(noinc.map((x, j) => (j === k ? { ...x, texto: ev.target.value } : x)))} className={entradaClase + ' text-sm' + (n.quitar ? ' line-through opacity-50' : '')} />
                <button type="button" onClick={() => setNoinc(noinc.map((x, j) => (j === k ? { ...x, quitar: !x.quitar } : x)))} className="rounded-lg p-2 text-gris-400 hover:bg-rojo-50 hover:text-rojo">{n.quitar ? <RotateCcw className="size-4" /> : <Trash2 className="size-4" />}</button>
              </div>
            ))}
            <Boton variante="secundario" icono={<Plus className="size-4" />} onClick={() => setNoinc([...noinc, { texto: '', quitar: false }])}>Añadir</Boton>
          </div>
        </Tarjeta>
      </div>
      {error && <div className="mt-5"><Aviso>{error}</Aviso></div>}

      {/* totales al momento + guardar */}
      <div className="fixed inset-x-0 bottom-[64px] z-20 border-t border-gris-200/80 bg-white/95 shadow-[0_-8px_24px_-12px_rgb(20_37_69/0.25)] backdrop-blur lg:bottom-0 lg:left-64">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6 lg:px-10">
          <Total t="Mano de obra" v={totales.mo} />
          <Total t="Material" v={totales.mat} />
          <Total t="Base" v={totales.base} oculto />
          <Total t={e.tipo_iva === null ? 'IVA' : `IVA ${Math.round(e.tipo_iva * 100)} %`} v={totales.iva} oculto />
          <div>
            <div className="text-xs text-gris-500">Total{totales.falta ? ` (faltan ${totales.falta})` : ''}</div>
            <div className="font-display text-xl font-extrabold text-azul-600"><NumeroAnimado valor={totales.total} /></div>
          </div>
          <Boton className="ml-auto" cargando={guardar.isPending} disabled={totales.malos > 0} icono={<Save className="size-4" />} onClick={() => { setError(''); guardar.mutate() }}>
            {totales.malos ? 'Corrige los números en rojo' : `Guardar versión nueva${nCambios ? ` (${nCambios})` : ''}`}
          </Boton>
        </div>
      </div>
    </div>
  )
}

function Bloque({ icono, titulo, total, children }: { icono: ReactNode; titulo: string; total: number; children: ReactNode }) {
  return (
    <Tarjeta className="mt-6 overflow-hidden">
      <div className="flex items-center justify-between border-b border-gris-100 px-5 py-4">
        <div className="flex items-center gap-2 font-display font-bold"><span className="grid size-7 place-items-center rounded-lg bg-azul-50 text-azul-600">{icono}</span>{titulo}</div>
        <div className="cifras font-bold">{eur(total)}</div>
      </div>
      <div className="hidden grid-cols-[minmax(0,1fr)_96px_110px_110px_40px] gap-3 px-5 pt-3 text-[11px] font-semibold uppercase tracking-wide text-gris-400 sm:grid">
        <span>Concepto</span><span className="text-right">Cantidad</span><span className="text-right">Precio €</span><span className="text-right">Importe</span><span />
      </div>
      <div className="divide-y divide-gris-100">{children}</div>
    </Tarjeta>
  )
}

function FilaEditable({ f, detalle, unidad, importe, cambiar }: { f: Fila; detalle?: string; unidad?: string; importe: number | null | 'mal'; cambiar: (f: Fila) => void }) {
  const tocada = f.nombre !== f.original.nombre || f.cantidad !== f.original.cantidad || f.precio !== f.original.precio
  const mal = (v: string) => Number.isNaN(leer(v))
  const num = 'w-full rounded-lg border px-2.5 py-2 text-right text-sm cifras transition focus:outline-none focus:ring-4 focus:ring-azul-100'
  return (
    <motion.div layout className={clsx('grid grid-cols-2 gap-3 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_96px_110px_110px_40px] sm:items-center', tocada && !f.quitar && 'bg-azul-50/50', f.quitar && 'opacity-45')}>
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <input value={f.nombre} onChange={(e) => cambiar({ ...f, nombre: e.target.value })} className={clsx('w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-medium transition hover:border-gris-200 focus:border-azul-400 focus:bg-white focus:outline-none', f.quitar && 'line-through')} />
        {detalle && <div className="px-2 text-xs text-gris-400">{detalle}</div>}
      </div>
      <label className="flex items-center gap-1.5 sm:block">
        <span className="text-xs text-gris-500 sm:hidden">Cantidad{unidad ? ` (${unidad})` : ''}</span>
        <input inputMode="decimal" value={f.cantidad} onChange={(e) => cambiar({ ...f, cantidad: e.target.value })} className={clsx(num, mal(f.cantidad) ? 'border-rojo text-rojo' : 'border-gris-200')} />
      </label>
      <label className="flex items-center gap-1.5 sm:block">
        <span className="text-xs text-gris-500 sm:hidden">Precio €</span>
        <input inputMode="decimal" value={f.precio} placeholder="PENDIENTE" onChange={(e) => cambiar({ ...f, precio: e.target.value })} className={clsx(num, 'placeholder:text-[11px] placeholder:font-bold placeholder:text-rojo/60', mal(f.precio) ? 'border-rojo text-rojo' : 'border-gris-200')} />
      </label>
      <div className="cifras text-right text-sm font-semibold">
        {importe === 'mal' ? <span className="text-xs font-bold text-rojo">número no válido</span> : importe === null ? <span className="rounded bg-rojo-50 px-1.5 py-0.5 text-xs font-bold text-rojo">PENDIENTE</span> : eur(importe)}
      </div>
      <button type="button" onClick={() => cambiar({ ...f, quitar: !f.quitar })} title={f.quitar ? 'Volver a poner' : 'Quitar'} className="justify-self-end rounded-lg p-2 text-gris-400 transition hover:bg-rojo-50 hover:text-rojo">
        {f.quitar ? <RotateCcw className="size-4" /> : <Trash2 className="size-4" />}
      </button>
    </motion.div>
  )
}

function Total({ t, v, oculto = false }: { t: string; v: number | null; oculto?: boolean }) {
  return (
    <div className={oculto ? 'hidden md:block' : ''}>
      <div className="text-xs text-gris-500">{t}</div>
      <div className="cifras text-[15px] font-bold">{v === null ? 'Pendiente' : eur(v)}</div>
    </div>
  )
}

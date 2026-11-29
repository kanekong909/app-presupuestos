// ALMACÉN — el material que la empresa tiene en stock físico. Son productos del proveedor «ALMACÉN»: salen en el buscador y la IA los prefiere.
// Aquí se dan de alta, se ajusta la cantidad (entradas, salidas, recuento) y se ve el historial. Al aceptar un presupuesto se resta solo.
import { clsx } from 'clsx'
import { AlertTriangle, ChevronDown, History, Minus, Package, Pencil, Plus, Search, Warehouse, X } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { BorrarConfirmando } from '../../componentes/Borrar'
import { Foto } from '../../componentes/Foto'
import { api, ErrorApi, type Candidato } from '../../lib/api'
import { eur, fecha } from '../../lib/formato'

const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')
const num = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',')

export type ProductoAlmacen = Candidato & { stock: number; stock_minimo: number | null; bajo_minimo: boolean }
interface Movimiento { fecha: string; cantidad: number; stock_despues: number | null; motivo: string; presupuesto: { id: number; numero: string } | null; usuario: string | null }

export function Almacen() {
  const qc = useQueryClient()
  const [filtro, setFiltro] = useState('')
  const q = useQuery({ queryKey: ['almacen'], queryFn: () => api<{ productos: ProductoAlmacen[] }>('almacen') })
  const refrescar = () => { qc.invalidateQueries({ queryKey: ['almacen'] }); qc.invalidateQueries({ queryKey: ['catalogo'] }); qc.invalidateQueries({ queryKey: ['proveedores'] }) }
  const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const lista = (q.data?.productos ?? []).filter((p) => plano([p.nombre, p.codigo ?? '', p.marca ?? '', p.descripcion ?? ''].join(' ')).includes(plano(filtro.trim())))
  const bajos = (q.data?.productos ?? []).filter((p) => p.bajo_minimo)
  return (
    <div className="grid gap-4">
      <Tarjeta className="p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Warehouse className="size-5 text-azul-500" /> Almacén</h2>
        <p className="mt-1 max-w-2xl text-sm text-gris-500">El material que tenéis <strong>en stock</strong>. Sale en el buscador del presupuesto (proveedor «ALMACÉN») y la IA lo <strong>elige antes que comprarlo fuera</strong> si hay bastante. Cuando un presupuesto pasa a <strong>ACEPTADO</strong>, lo que usa se resta solo; si deja de estar aceptado o se borra, vuelve.</p>
        <p className="mt-1 max-w-2xl text-sm text-gris-500">El precio que se escribe es <strong>lo que costó, sin IVA</strong>: el sistema le pone el margen de material.</p>
        <NuevoProducto alCrear={refrescar} />
      </Tarjeta>
      {bajos.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amarillo-300 bg-amarillo-100/70 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amarillo-600" />
          <span><strong>{bajos.length === 1 ? 'Hay 1 producto' : `Hay ${bajos.length} productos`} con poco stock (en el mínimo o por debajo): </strong>{bajos.map((p) => `${p.nombre} (${num(p.stock)})`).join(' · ')}. Conviene pedir más.</span>
        </div>
      )}
      <Tarjeta className="overflow-hidden">
        <div className="border-b border-gris-100 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
            <input className={entradaClase + ' !py-2 pl-9'} value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar en el almacén…" aria-label="Buscar en el almacén" />
          </div>
        </div>
        {q.isLoading && <Cargando />}
        {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
        {q.data && q.data.productos.length === 0 && <p className="p-8 text-center text-sm text-gris-500">Todavía no hay nada en el almacén. Añade el primer producto con «Nuevo producto».</p>}
        {q.data && q.data.productos.length > 0 && lista.length === 0 && <p className="p-6 text-center text-sm text-gris-500">Nada con esa búsqueda.</p>}
        <ul className="divide-y divide-gris-100">{lista.map((p) => <Fila key={p.id} p={p} alCambiar={refrescar} />)}</ul>
      </Tarjeta>
    </div>
  )
}

const vacio = { nombre: '', referencia: '', marca: '', unidad: 'ud', precio: '', stock: '', stock_minimo: '', imagen: '', descripcion: '' }

function Campos({ d, setD, nuevo }: { d: typeof vacio; setD: (d: typeof vacio) => void; nuevo: boolean }) {
  const et = 'text-xs font-semibold text-gris-600'
  const c = (k: keyof typeof vacio) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value })
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className={et + ' sm:col-span-2'}>Nombre<input autoFocus={nuevo} className={entradaClase + ' mt-1 !py-2'} maxLength={300} value={d.nombre} onChange={c('nombre')} placeholder="Ej.: Magnetotérmico Schneider iK60N 1P+N 16 A" /></label>
      <label className={et}>Referencia<input className={entradaClase + ' mt-1 !py-2'} maxLength={150} value={d.referencia} onChange={c('referencia')} placeholder="Ej.: A9K17616" /></label>
      <label className={et}>Marca<input className={entradaClase + ' mt-1 !py-2'} maxLength={100} value={d.marca} onChange={c('marca')} placeholder="Ej.: Schneider" /></label>
      <label className={et}>Coste (lo que nos costó, € sin IVA)<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={d.precio} onChange={c('precio')} placeholder="Ej.: 4,50" /></label>
      <label className={et}>Se cuenta por<select className={entradaClase + ' mt-1 !py-2'} value={d.unidad} onChange={c('unidad')}><option value="ud">Unidad</option><option value="m">Metro</option></select></label>
      {nuevo && <label className={et}>Cantidad que hay ahora<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={d.stock} onChange={c('stock')} placeholder="Ej.: 12" /></label>}
      <label className={et}>Stock mínimo (aviso de pedir más)<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={d.stock_minimo} onChange={c('stock_minimo')} placeholder="Opcional. Ej.: 3" /></label>
      <label className={et + ' sm:col-span-2'}>Foto (enlace de la imagen, https://…)<input className={entradaClase + ' mt-1 !py-2'} value={d.imagen} onChange={c('imagen')} placeholder="Opcional" /></label>
      <label className={et + ' sm:col-span-2'}>Descripción<textarea className={entradaClase + ' mt-1 min-h-16 !py-2'} maxLength={1000} value={d.descripcion} onChange={c('descripcion')} placeholder="Opcional. Ej.: para cuadros de vivienda; está en la furgoneta 2" /></label>
    </div>
  )
}

function NuevoProducto({ alCrear }: { alCrear: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [d, setD] = useState(vacio)
  const crear = useMutation({
    mutationFn: () => api('almacen', { metodo: 'POST', cuerpo: { ...d, stock: d.stock || 0 } }),
    onSuccess: () => { toast.success('Producto añadido al almacén'); setD(vacio); setAbierto(false); alCrear() },
    onError: (e) => toast.error(mensaje(e)),
  })
  if (!abierto) return <Boton className="mt-3 !px-4 !py-2 text-sm" icono={<Plus className="size-4" />} onClick={() => setAbierto(true)}>Nuevo producto</Boton>
  return (
    <form className="mt-3 rounded-xl border border-gris-200 p-3" onSubmit={(e) => { e.preventDefault(); crear.mutate() }}>
      <Campos d={d} setD={setD} nuevo />
      <div className="mt-3 flex gap-2">
        <Boton type="submit" className="!px-4 !py-2 text-sm" icono={<Plus className="size-4" />} cargando={crear.isPending} disabled={d.nombre.trim().length < 3 || !d.precio.trim()}>Añadir al almacén</Boton>
        <Boton type="button" variante="suave" className="!px-3 !py-2" onClick={() => setAbierto(false)} aria-label="Cancelar"><X className="size-4" /></Boton>
      </div>
    </form>
  )
}

function Fila({ p, alCambiar }: { p: ProductoAlmacen; alCambiar: () => void }) {
  const [editando, setEditando] = useState(false)
  const [moviendo, setMoviendo] = useState(false)
  const [historial, setHistorial] = useState(false)
  const [d, setD] = useState(vacio)
  const guardar = useMutation({
    mutationFn: () => api('almacen/' + p.id, { metodo: 'PATCH', cuerpo: { nombre: d.nombre, referencia: d.referencia, marca: d.marca, unidad: d.unidad, precio: d.precio, stock_minimo: d.stock_minimo, imagen: d.imagen, descripcion: d.descripcion } }),
    onSuccess: () => { toast.success('Guardado'); setEditando(false); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const baja = useMutation({ mutationFn: () => api('almacen/' + p.id, { metodo: 'DELETE' }), onSuccess: () => { toast.success('Dado de baja del almacén'); alCambiar() }, onError: (e) => toast.error(mensaje(e)) })
  const abrirEdicion = () => {
    setD({ nombre: p.nombre, referencia: p.codigo ?? '', marca: p.marca && !p.marca_deducida ? p.marca : '', unidad: (p.unidad ?? 'UD').toUpperCase() === 'M' ? 'm' : 'ud', precio: String(p.precio).replace('.', ','),
      stock: '', stock_minimo: p.stock_minimo === null ? '' : num(p.stock_minimo), imagen: p.imagen ?? '', descripcion: p.descripcion ?? '' })
    setEditando(true)
  }
  if (editando) {
    return (
      <li className="px-4 py-4 sm:px-5">
        <form onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
          <Campos d={d} setD={setD} nuevo={false} />
          <div className="mt-3 flex gap-2">
            <Boton type="submit" className="!px-4 !py-2 text-sm" cargando={guardar.isPending} disabled={d.nombre.trim().length < 3}>Guardar</Boton>
            <Boton type="button" variante="suave" className="!px-3 !py-2" onClick={() => setEditando(false)} aria-label="Cancelar"><X className="size-4" /></Boton>
          </div>
          <p className="mt-2 text-xs text-gris-500">La cantidad no se cambia aquí: usa «Entrada / salida» para que quede en el historial.</p>
        </form>
      </li>
    )
  }
  return (
    <li className={clsx('px-4 py-3 text-sm sm:px-5', p.bajo_minimo && 'bg-amarillo-100/40')}>
      <div className="flex flex-wrap items-center gap-3">
        <Foto src={p.imagen} alt={p.nombre} className="size-12" relleno={<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-dashed border-gris-200 text-gris-300"><Package className="size-5" /></div>} />
        <div className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere]">
          <div className="font-semibold leading-snug">{p.nombre}</div>
          <div className="mt-0.5 text-xs text-gris-500">{[p.codigo, p.marca ? 'Marca: ' + p.marca : null, 'coste ' + eur(p.precio) + ' sin IVA'].filter(Boolean).join(' · ')}</div>
          {p.descripcion && <p className="mt-0.5 line-clamp-2 text-xs text-gris-500">{p.descripcion}</p>}
        </div>
        <div className="shrink-0 text-right">
          <div className={clsx('cifras font-display text-xl font-extrabold', p.stock <= 0 ? 'text-rojo' : p.bajo_minimo ? 'text-amarillo-600' : 'text-tinta')}>{num(p.stock)} <span className="text-xs font-semibold text-gris-500">{(p.unidad ?? 'ud').toLowerCase()}</span></div>
          <div className="text-[11px] text-gris-400">{p.stock_minimo !== null ? `mínimo ${num(p.stock_minimo)}` : 'sin mínimo'}{p.bajo_minimo && ' · pedir más'}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Boton variante="secundario" className="!px-3 !py-1.5 text-xs" icono={<Plus className="size-3.5" />} onClick={() => setMoviendo(!moviendo)}>Entrada / salida</Boton>
          <button type="button" onClick={() => setHistorial(!historial)} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-azul-50 hover:text-azul-600" aria-label={'Historial de ' + p.nombre} title="Historial"><History className="size-4" /></button>
          <button type="button" onClick={abrirEdicion} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-azul-50 hover:text-azul-600" aria-label={'Editar ' + p.nombre} title="Editar"><Pencil className="size-4" /></button>
          <BorrarConfirmando soloIcono titulo={'Dar de baja ' + p.nombre} textoSeguro="¿Dar de baja?" cargando={baja.isPending} alBorrar={() => baja.mutate()} className="!size-8" />
        </div>
      </div>
      {moviendo && <Mover p={p} alHecho={() => { setMoviendo(false); alCambiar() }} />}
      {historial && <Historial id={p.id} />}
    </li>
  )
}

/** Entrada (compra), salida (uso, rotura) o recuento (la cantidad exacta que hay). Siempre con motivo: queda en el historial. */
function Mover({ p, alHecho }: { p: ProductoAlmacen; alHecho: () => void }) {
  const [tipo, setTipo] = useState<'entrada' | 'salida' | 'recuento'>('entrada')
  const [cant, setCant] = useState('')
  const [motivo, setMotivo] = useState('')
  const n = Number(cant.replace(',', '.'))
  const mover = useMutation({
    mutationFn: () => api('almacen/' + p.id + '/movimientos', { metodo: 'POST', cuerpo: { cantidad: tipo === 'salida' ? -n : n, fijar: tipo === 'recuento', motivo: motivo || (tipo === 'entrada' ? 'Compra' : tipo === 'salida' ? 'Salida' : 'Recuento') } }),
    onSuccess: () => { toast.success('Stock actualizado'); alHecho() },
    onError: (e) => toast.error(mensaje(e)),
  })
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-gris-200 bg-white p-3 sm:ml-16" onSubmit={(e) => { e.preventDefault(); mover.mutate() }}>
      <div className="inline-flex rounded-lg bg-gris-100 p-0.5 text-xs font-semibold">
        {([['entrada', 'Entrada', Plus], ['salida', 'Salida', Minus], ['recuento', 'Recuento', ChevronDown]] as const).map(([k, t]) => (
          <button key={k} type="button" onClick={() => setTipo(k)} className={clsx('rounded-md px-3 py-1.5 transition', tipo === k ? 'bg-white text-azul-700 shadow-sm' : 'text-gris-500')}>{t}</button>
        ))}
      </div>
      <label className="flex flex-col text-xs font-semibold text-gris-600">{tipo === 'recuento' ? 'Hay exactamente' : 'Cantidad'}<input autoFocus className={entradaClase + ' mt-1 !w-24 !py-1.5'} inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} /></label>
      <label className="flex min-w-0 flex-1 basis-48 flex-col text-xs font-semibold text-gris-600">Motivo<input className={entradaClase + ' mt-1 !py-1.5'} maxLength={255} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={tipo === 'entrada' ? 'Ej.: compra a Novelec, albarán 123' : tipo === 'salida' ? 'Ej.: avería en casa de un cliente, se rompió…' : 'Ej.: recuento de fin de mes'} /></label>
      <Boton type="submit" className="!px-4 !py-2 text-sm" cargando={mover.isPending} disabled={!(n > 0 || (tipo === 'recuento' && cant.trim() !== '' && n >= 0))}>Guardar</Boton>
    </form>
  )
}

function Historial({ id }: { id: number }) {
  const q = useQuery({ queryKey: ['almacen-mov', id], queryFn: () => api<{ movimientos: Movimiento[] }>(`almacen/${id}/movimientos`) })
  return (
    <div className="mt-3 sm:ml-16">
      {q.isLoading && <Cargando />}
      {q.error && <Aviso>{mensaje(q.error)}</Aviso>}
      {q.data && q.data.movimientos.length === 0 && <p className="text-xs text-gris-500">Sin movimientos todavía.</p>}
      {q.data && q.data.movimientos.length > 0 && (
        <ul className="divide-y divide-gris-100 rounded-xl border border-gris-200 bg-white text-xs">
          {q.data.movimientos.map((m, i) => (
            <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <span className={clsx('cifras w-14 shrink-0 font-bold', m.cantidad > 0 ? 'text-verde' : 'text-rojo')}>{m.cantidad > 0 ? '+' : ''}{num(m.cantidad)}</span>
              <span className="min-w-0 flex-1">{m.motivo}{m.presupuesto && <> · <Link className="font-semibold text-azul-600 hover:underline" to={'/presupuestos/' + m.presupuesto.id}>{m.presupuesto.numero}</Link></>}</span>
              <span className="text-gris-500">{m.stock_despues !== null ? `queda ${num(m.stock_despues)}` : ''}</span>
              <span className="text-gris-400">{fecha(m.fecha)}{m.usuario ? ' · ' + m.usuario : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

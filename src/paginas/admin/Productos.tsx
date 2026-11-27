// PRODUCTOS POR PROVEEDOR — ver qué tiene guardado cada proveedor, buscar entre sus productos, saber cuáles se usan en los presupuestos (y por qué no los que no),
// y traer productos nuevos de la web de Novelec.
import { clsx } from 'clsx'
import { CheckCircle2, ChevronLeft, ChevronRight, DownloadCloud, FileSpreadsheet, Image as ImagenIcono, List, Package, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { Foto, VisorFotos } from '../../componentes/Foto'
import { api, ErrorApi, type ProductoCatalogo, type Proveedor } from '../../lib/api'
import { eur } from '../../lib/formato'
import { useSesion } from '../../lib/sesion'

const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')
const n = (x?: number | null) => (x ?? 0).toLocaleString('es-ES')

export function Productos() {
  const { usuario } = useSesion()
  const qc = useQueryClient()
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<{ proveedores: Proveedor[] }>('proveedores') })
  const [elegido, setElegido] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [buscado, setBuscado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [vista, setVista] = useState<'lista' | 'fotos'>('lista')   // «fotos» = galería con el visor
  const [soloFoto, setSoloFoto] = useState(false)
  const [visor, setVisor] = useState<number | null>(null)

  // Se elige el primer proveedor al cargar
  useEffect(() => { if (!elegido && proveedores.data?.proveedores.length) setElegido(proveedores.data.proveedores[0].proveedor) }, [proveedores.data, elegido])
  useEffect(() => { setPagina(1) }, [elegido, buscado, soloFoto, vista])

  const lista = useQuery({
    queryKey: ['catalogo-proveedor', elegido, buscado, pagina, soloFoto, vista],
    enabled: !!elegido,
    queryFn: () => api<{ total: number; paginas: number; productos: ProductoCatalogo[] }>(`productos/catalogo?proveedor=${encodeURIComponent(elegido ?? '')}&q=${encodeURIComponent(buscado)}&pagina=${pagina}&limite=${vista === 'fotos' ? 36 : 30}${soloFoto ? '&foto=1' : ''}`),
    placeholderData: keepPreviousData,
  })
  const actual = proveedores.data?.proveedores.find((p) => p.proveedor === elegido)
  // Las fotos de esta página: el visor pasa de una a otra con las flechas
  const fotos = (lista.data?.productos ?? []).filter((p) => p.imagen).map((p) => ({ src: p.imagen as string, alt: p.nombre, detalle: [p.codigo, p.marca, p.precio > 0 ? eur(p.precio) : ''].filter(Boolean).join(' · ') }))
  const posicion = (id: number) => (lista.data?.productos ?? []).filter((p) => p.imagen).findIndex((p) => p.id === id)

  return (
    <div className="grid gap-4">
      <Tarjeta className="p-5">
        <h2 className="font-display text-lg font-bold">Productos por proveedor</h2>
        <p className="mt-1 max-w-2xl text-sm text-gris-500">Elige un proveedor para ver los productos que tiene guardados. Los marcados «no se usa» no salen en las búsquedas de los presupuestos, y se indica por qué (sin precio, inactivo o no importable).</p>
      </Tarjeta>

      {proveedores.isLoading && <Cargando />}
      {proveedores.error && <Aviso>{mensaje(proveedores.error)}</Aviso>}
      {proveedores.data?.proveedores.length === 0 && <Aviso tono="info">Todavía no hay ningún producto guardado de ningún proveedor.</Aviso>}

      <div className="flex flex-wrap gap-2">
        {proveedores.data?.proveedores.map((p) => (
          <button key={p.proveedor} type="button" onClick={() => { setElegido(p.proveedor); setTexto(''); setBuscado('') }}
            className={clsx('rounded-xl border px-4 py-2 text-left transition', elegido === p.proveedor ? 'border-azul-500 bg-azul-50' : 'border-gris-200 bg-white hover:border-azul-200')}>
            <div className="text-sm font-bold">{p.proveedor}</div>
            <div className="cifras text-xs text-gris-500">{n(p.total)} productos · {n(p.utiles)} se usan</div>
          </button>
        ))}
      </div>

      {elegido && actual && (
        <Tarjeta className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-gris-100 p-4">
            <form className="flex min-w-0 flex-1 basis-64 gap-2" onSubmit={(e) => { e.preventDefault(); setBuscado(texto.trim()) }}>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
                <input className={entradaClase + ' !py-2 pl-9'} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={`Buscar en ${elegido}: nombre, referencia o marca`} aria-label="Buscar" />
              </div>
              <Boton type="submit" className="!px-4 !py-2 text-sm" cargando={lista.isFetching}>Buscar</Boton>
            </form>
            <div className="cifras text-sm text-gris-500">{lista.data ? <><strong className="text-tinta">{n(lista.data.total)}</strong> {buscado ? 'resultados' : 'productos'}</> : ''}{actual.total > 0 && ` · ${n(actual.con_foto)} con foto`}</div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gris-100 px-4 py-2.5">
            <div role="group" aria-label="Cómo ver los productos" className="inline-flex rounded-xl bg-gris-100 p-1">
              {([['lista', 'Lista', List], ['fotos', 'Fotos', ImagenIcono]] as const).map(([k, t, Icono]) => (
                <button key={k} type="button" onClick={() => setVista(k)} aria-pressed={vista === k}
                  className={clsx('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition', vista === k ? 'bg-white text-azul-700 shadow-sm' : 'text-gris-500 hover:text-tinta')}><Icono className="size-4" />{t}</button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gris-600">
              <input type="checkbox" className="size-4 accent-[var(--color-azul-500)]" checked={soloFoto} onChange={(e) => setSoloFoto(e.target.checked)} /> Solo los que tienen foto
            </label>
          </div>
          {actual.con_foto === 0 && (
            <p className="border-b border-gris-100 bg-azul-50/60 px-4 py-2 text-xs text-azul-700">De {elegido} no hay fotos guardadas todavía: su catálogo no las incluye. Solo salen las de los productos que se traen de la web de Novelec.</p>
          )}

          {actual.total - actual.utiles > 0 && !buscado && (
            <p className="border-b border-gris-100 bg-amarillo-100/50 px-4 py-2 text-xs text-[#7a4e00]">{n(actual.total - actual.utiles)} de los {n(actual.total)} productos de {elegido} no se usan en los presupuestos. En la lista aparece el motivo de cada uno.</p>
          )}

          {lista.error && <div className="p-4"><Aviso>{mensaje(lista.error)}</Aviso></div>}
          {lista.data && lista.data.total === 0 && (
            <div className="p-8 text-center text-sm text-gris-500">
              {buscado ? <>Ningún producto de {elegido} encaja con «{buscado}».</> : <>{elegido} no tiene productos guardados todavía.</>}
              {elegido.toLowerCase() === 'novelec' && <> Los de Novelec se guardan al buscarlos en su web: usa «Traer de Novelec» aquí abajo.</>}
            </div>
          )}
          <ul className="divide-y divide-gris-100">
            {vista === 'lista' && lista.data?.productos.map((p) => (
              <li key={p.id} className={clsx('flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm', !p.usable && 'bg-gris-50')}>
                <Foto src={p.imagen} alt={p.nombre} galeria={fotos} indice={posicion(p.id)} className="size-12" relleno={<div className="size-12 shrink-0 rounded-xl border border-dashed border-gris-200" />} />
                <div className="min-w-0 flex-1 basis-[12rem] [overflow-wrap:anywhere]">
                  <div className="font-medium leading-snug">{p.nombre}</div>
                  <div className="text-xs text-gris-400">{[p.codigo, p.marca].filter(Boolean).join(' · ')}</div>
                </div>
                {!p.usable && <span className="rounded-full bg-amarillo-100 px-2 py-0.5 text-[11px] font-semibold text-[#7a4e00]">No se usa · {p.motivo}</span>}
                <div className="cifras ml-auto text-right"><div className="font-semibold">{p.precio > 0 ? eur(p.precio) : '—'}</div><div className="text-[11px] text-gris-400">{p.unidad}</div></div>
              </li>
            ))}
          </ul>
          {vista === 'fotos' && lista.data && lista.data.productos.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {lista.data.productos.map((p) => (
                <li key={p.id} className={clsx('overflow-hidden rounded-xl border border-gris-200 bg-white', !p.usable && 'opacity-70')}>
                  {p.imagen
                    ? <button type="button" onClick={() => setVisor(posicion(p.id))} className="block aspect-square w-full cursor-zoom-in bg-white" aria-label={'Ver la foto de ' + p.nombre}><img src={p.imagen} alt={p.nombre} loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain p-2" /></button>
                    : <div className="grid aspect-square w-full place-items-center bg-gris-50 text-gris-300"><Package className="size-8" /></div>}
                  <div className="p-2.5">
                    <div className="line-clamp-2 text-xs font-medium leading-snug">{p.nombre}</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2"><span className="cifras text-sm font-bold">{p.precio > 0 ? eur(p.precio) : '—'}</span><span className="truncate text-[11px] text-gris-400">{p.codigo}</span></div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {visor !== null && fotos.length > 0 && <VisorFotos fotos={fotos} inicio={visor} alCerrar={() => setVisor(null)} />}
          {lista.data && lista.data.paginas > 1 && (
            <div className="flex items-center justify-between border-t border-gris-100 px-4 py-2.5 text-sm">
              <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<ChevronLeft className="size-4" />} disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</Boton>
              <span className="cifras text-gris-500">Página {pagina} de {n(lista.data.paginas)}</span>
              <Boton variante="suave" className="!px-3 !py-1.5 text-xs" iconoDetras={<ChevronRight className="size-4" />} disabled={pagina >= lista.data.paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</Boton>
            </div>
          )}
        </Tarjeta>
      )}

      {elegido && <PreciosPorActualizar proveedor={elegido} alCambiar={() => { qc.invalidateQueries({ queryKey: ['catalogo-proveedor'] }); qc.invalidateQueries({ queryKey: ['catalogo'] }) }} />}
      {usuario?.rol === 'admin' && elegido && <ActualizarDesdeTabla proveedor={elegido} alAplicar={() => { qc.invalidateQueries({ queryKey: ['proveedores'] }); qc.invalidateQueries({ queryKey: ['catalogo-proveedor'] }); qc.invalidateQueries({ queryKey: ['catalogo'] }) }} />}
      {usuario?.rol === 'admin' && <TraerDeNovelec alTraer={() => { qc.invalidateQueries({ queryKey: ['proveedores'] }); qc.invalidateQueries({ queryKey: ['catalogo-proveedor'] }) }} />}
    </div>
  )
}

type PorActualizar = { id: number; nombre: string; codigo: string | null; precio: number; iva_incluido?: boolean; unidad: string | null; precio_fecha?: string | null; dias: number | null; usos: number }

/** Los productos que SE USAN en los presupuestos y tienen el precio viejo: lo que de verdad importa poner al día (unas decenas, no los miles del catálogo). */
function PreciosPorActualizar({ proveedor, alCambiar }: { proveedor: string; alCambiar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['por-actualizar', proveedor], enabled: abierto, staleTime: 30_000,
    queryFn: () => api<{ productos: PorActualizar[] }>(`productos/por-actualizar?proveedor=${encodeURIComponent(proveedor)}&dias=45`),
  })
  const lista = q.data?.productos ?? []
  return (
    <Tarjeta className="p-5">
      <button type="button" onClick={() => setAbierto((v) => !v)} className="flex w-full items-center gap-2 text-left" aria-expanded={abierto}>
        <CheckCircle2 className="size-4 text-azul-500" />
        <h3 className="flex-1 font-display text-base font-bold">Precios de {proveedor} por actualizar (los que se usan en presupuestos)</h3>
        <ChevronRight className={clsx('size-4 text-gris-400 transition', abierto && 'rotate-90')} />
      </button>
      {abierto && (
        <div className="mt-3">
          <p className="max-w-3xl text-sm text-gris-500">No hace falta actualizar los miles de productos del catálogo: solo importan los que <strong>de verdad entran en tus presupuestos</strong>. Aquí salen esos, con el precio de hace más de mes y medio, <strong>los más usados primero</strong>. Mira el precio en la web, escríbelo y pulsa Guardar.</p>
          {q.isLoading && <Cargando />}
          {q.error && <div className="mt-2"><Aviso>{mensaje(q.error)}</Aviso></div>}
          {q.data && lista.length === 0 && <p className="mt-3 text-sm font-semibold text-verde">Todo al día: ningún producto usado tiene el precio viejo.</p>}
          {lista.length > 0 && (
            <ul className="mt-3 divide-y divide-gris-100 rounded-xl border border-gris-200">
              {lista.map((p) => <FilaPorActualizar key={p.id} p={p} alGuardar={() => { qc.invalidateQueries({ queryKey: ['por-actualizar'] }); alCambiar() }} />)}
            </ul>
          )}
        </div>
      )}
    </Tarjeta>
  )
}

function FilaPorActualizar({ p, alGuardar }: { p: PorActualizar; alGuardar: () => void }) {
  const [precio, setPrecio] = useState(String(p.precio).replace('.', ','))
  const [conIva, setConIva] = useState(!!p.iva_incluido)
  const guardar = useMutation({
    mutationFn: () => api('productos/' + p.id + '/precio', { metodo: 'PUT', cuerpo: { precio, iva_incluido: conIva } }),
    onSuccess: () => { toast.success('Precio guardado.'); alGuardar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
      <div className="min-w-0 basis-64 flex-1 [overflow-wrap:anywhere]">
        <div className="text-sm font-medium leading-snug">{p.nombre}</div>
        <div className="text-xs text-gris-500">{p.codigo} · usado en {p.usos} {p.usos === 1 ? 'línea' : 'líneas'} · precio {p.precio_fecha ? `del ${p.precio_fecha}${p.dias !== null ? ` (hace ${p.dias} días)` : ''}` : 'sin fecha'} · <a className="font-semibold text-azul-600 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent('site:obramat.es ' + (p.codigo ?? p.nombre))}`}>buscar en obramat.es</a></div>
      </div>
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
        <input className={entradaClase + ' !w-24 !py-1.5'} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} aria-label={'Precio de ' + p.nombre} />
        <label className="flex items-center gap-1 text-xs text-gris-600"><input type="checkbox" checked={conIva} onChange={(e) => setConIva(e.target.checked)} /> con IVA</label>
        <Boton type="submit" className="!px-3 !py-1.5 text-xs" cargando={guardar.isPending}>Guardar</Boton>
      </form>
    </li>
  )
}

interface ResultadoTabla {
  proveedor: string; aplicado: boolean; filas: number; actualizados: number; nuevos: number; sin_cambios: number; omitidos: number
  con_iva: boolean; variacion_media: number | null; aviso: string | null; errores: string[]
  ejemplos: { referencia: string; nombre: string; nuevo: boolean; cambios: { campo: string; antes: string | number | null; ahora: string | number | null }[] }[]
}

/** Actualiza en bloque los nombres y precios de un proveedor desde una tabla (Excel/CSV): se casa por la referencia. Primero se REVISA lo que cambiaría y después se aplica. */
function ActualizarDesdeTabla({ proveedor, alAplicar }: { proveedor: string; alAplicar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [op, setOp] = useState({ nombres: true, precios: true, marcas: true, fotos: true, crear: true })
  const [iva, setIva] = useState<'auto' | 'si' | 'no'>('auto')
  const [res, setRes] = useState<ResultadoTabla | null>(null)
  const archivo = useRef<HTMLInputElement>(null)
  const cuerpo = (aplicar: boolean) => ({ proveedor, texto, aplicar, opciones: { ...op, con_iva: iva === 'auto' ? null : iva === 'si' } })
  const revisar = useMutation({ mutationFn: () => api<ResultadoTabla>('productos/importar-tabla', { metodo: 'POST', cuerpo: cuerpo(false) }), onSuccess: setRes, onError: (e) => { setRes(null); toast.error(mensaje(e)) } })
  const aplicar = useMutation({
    mutationFn: () => api<ResultadoTabla>('productos/importar-tabla', { metodo: 'POST', cuerpo: cuerpo(true) }),
    onSuccess: (r) => { setRes(r); toast.success(`Hecho: ${r.actualizados} actualizados y ${r.nuevos} nuevos.`); alAplicar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const cambia = () => setRes(null)   // si se toca la tabla o las opciones, hay que volver a revisar
  async function leerArchivo(f: File | undefined) {
    if (!f) return
    const buf = await f.arrayBuffer()
    let t: string
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { t = new TextDecoder('windows-1252').decode(buf) }   // los CSV de Excel suelen venir en Windows-1252
    setTexto(t); cambia()
  }
  const marca = (k: keyof typeof op, t: string) => <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={op[k]} onChange={(e) => { setOp({ ...op, [k]: e.target.checked }); cambia() }} /> {t}</label>
  return (
    <Tarjeta className="p-5">
      <button type="button" onClick={() => setAbierto((v) => !v)} className="flex w-full items-center gap-2 text-left" aria-expanded={abierto}>
        <FileSpreadsheet className="size-4 text-azul-500" />
        <h3 className="flex-1 font-display text-base font-bold">Actualizar los nombres y precios de {proveedor} desde una tabla</h3>
        <ChevronRight className={clsx('size-4 text-gris-400 transition', abierto && 'rotate-90')} />
      </button>
      {abierto && (
        <div className="mt-3">
          <p className="max-w-3xl text-sm text-gris-500">Sirve para poner al día muchos productos de una vez. Cada fila se une al producto por su <strong>referencia</strong>; si no existe, se añade. <strong>Lo que no está en la tabla no se toca</strong>, y una celda vacía no borra nada. Antes de guardar, se te enseña lo que cambiaría.</p>
          <p className="mt-2 max-w-3xl text-sm text-gris-500">La <strong>primera fila</strong> son los nombres de las columnas: <code>referencia</code> (o ref, sku, código), <code>nombre</code>, <code>precio</code> y, si quieres, <code>marca</code>, <code>url</code>, <code>imagen</code>. Copia las celdas desde Excel y pégalas aquí, o elige un archivo CSV.</p>
          <textarea className={entradaClase + ' mt-3 font-mono text-xs'} rows={6} value={texto} onChange={(e) => { setTexto(e.target.value); cambia() }} placeholder={'referencia\tnombre\tprecio sin IVA\n25059535\tBALDOSA CORONACIÓN Blanco 40x19x4\t0,73'} aria-label="Tabla" />
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
            <input ref={archivo} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="hidden" onChange={(e) => { void leerArchivo(e.target.files?.[0]); e.target.value = '' }} />
            <Boton type="button" variante="secundario" className="!px-3 !py-1.5 text-xs" onClick={() => archivo.current?.click()}>Elegir un archivo CSV</Boton>
            <label className="flex items-center gap-1.5 text-sm">Los precios de la tabla son
              <select className="rounded-lg border border-gris-200 bg-white px-2 py-1 text-sm" value={iva} onChange={(e) => { setIva(e.target.value as 'auto' | 'si' | 'no'); cambia() }}>
                <option value="auto">según la cabecera («con IVA» / «sin IVA»)</option><option value="no">sin IVA</option><option value="si">con IVA</option>
              </select>
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5">{marca('precios', 'Actualizar precios')}{marca('nombres', 'Actualizar nombres')}{marca('marcas', 'Actualizar marcas')}{marca('fotos', 'Actualizar fotos')}{marca('crear', 'Añadir los que no estén')}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Boton type="button" icono={<Search className="size-4" />} className="!px-4 !py-2 text-sm" disabled={texto.trim().length < 5} cargando={revisar.isPending} onClick={() => revisar.mutate()}>Revisar lo que cambiaría</Boton>
            {res && !res.aplicado && (res.actualizados + res.nuevos > 0) && <Boton type="button" variante="secundario" icono={<CheckCircle2 className="size-4" />} className="!px-4 !py-2 text-sm" cargando={aplicar.isPending} onClick={() => aplicar.mutate()}>Aplicar estos cambios</Boton>}
          </div>
          {res && (
            <div className="mt-4">
              <p className="text-sm"><strong>{res.aplicado ? 'Hecho.' : 'Esto es lo que pasaría (todavía no se ha guardado nada):'}</strong> {res.actualizados} se actualizan · {res.nuevos} nuevos · {res.sin_cambios} no cambian · {res.omitidos} omitidos <span className="text-gris-500">(de {res.filas} filas; precios {res.con_iva ? 'con' : 'sin'} IVA)</span></p>
              {res.aviso && <div className="mt-2"><Aviso>{res.aviso}</Aviso></div>}
              {res.errores.length > 0 && <div className="mt-2"><Aviso>{res.errores.join(' ')}</Aviso></div>}
              {res.ejemplos.length > 0 && (
                <ul className="mt-2 max-h-80 divide-y divide-gris-100 overflow-y-auto rounded-xl border border-gris-200 text-sm">
                  {res.ejemplos.map((e) => (
                    <li key={e.referencia} className="px-3 py-2">
                      <div className="font-medium [overflow-wrap:anywhere]">{e.nombre} <span className="text-xs font-normal text-gris-400">· {e.referencia}{e.nuevo && ' · NUEVO'}</span></div>
                      {e.cambios.map((c) => <div key={c.campo} className="text-xs text-gris-600 [overflow-wrap:anywhere]"><span className="font-semibold">{c.campo}:</span> {c.antes !== null && c.antes !== '' && <><s className="text-gris-400">{String(c.antes)}</s> → </>}{String(c.ahora)}</div>)}
                    </li>
                  ))}
                </ul>
              )}
              {res.ejemplos.length >= 25 && <p className="mt-1 text-xs text-gris-500">Se enseñan los 25 primeros.</p>}
            </div>
          )}
        </div>
      )}
    </Tarjeta>
  )
}

/** Trae a la base los productos de una búsqueda en la web de Novelec (con su precio de profesional y su foto). */
function TraerDeNovelec({ alTraer }: { alTraer: () => void }) {
  const [q, setQ] = useState('')
  const [prov, setProv] = useState('NOVELEC')
  const traer = useMutation({
    mutationFn: () => api<{ importados: number; productos: { nombre: string }[] }>('productos/importar-novelec', { metodo: 'POST', cuerpo: { q, proveedor: prov } }),
    onSuccess: (r) => { toast.success(`${r.importados} productos de ${prov === 'NOVELEC' ? 'Novelec' : 'Solar Fácil'} guardados`); alTraer() },
    onError: (e) => toast.error(mensaje(e)),
  })
  return (
    <Tarjeta className="p-5">
      <h3 className="flex items-center gap-2 font-display text-base font-bold"><DownloadCloud className="size-4 text-azul-500" /> Traer de la web de un proveedor</h3>
      <p className="mt-1 text-sm text-gris-500">Busca en la web del proveedor (Novelec o Solar Fácil) con tu usuario y guarda los productos que salgan, con su precio y su foto. Tarda unos segundos.</p>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); traer.mutate() }}>
        <select className="rounded-lg border border-gris-200 bg-white px-2 py-2 text-sm" value={prov} onChange={(e) => setProv(e.target.value)} aria-label="Proveedor"><option value="NOVELEC">Novelec</option><option value="Solar Fácil">Solar Fácil</option></select>
        <input className={entradaClase + ' !w-auto min-w-52 flex-1 !py-2'} value={q} onChange={(e) => setQ(e.target.value)} placeholder={prov === 'NOVELEC' ? 'Ej.: magnetotérmico 16 A' : 'Ej.: inversor 5 kW'} aria-label="Qué traer de la web" />
        <Boton type="submit" icono={<DownloadCloud className="size-4" />} cargando={traer.isPending} disabled={q.trim().length < 2} className="!px-4 !py-2 text-sm">Traer</Boton>
      </form>
      {traer.data && <p className="mt-2 text-xs text-gris-500">Guardados: {traer.data.productos.map((p) => p.nombre).join(' · ')}{traer.data.importados > traer.data.productos.length ? '…' : ''}</p>}
    </Tarjeta>
  )
}

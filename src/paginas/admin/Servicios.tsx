// BASE DE SERVICIOS — ver, buscar, añadir, editar y borrar los servicios que usa el cálculo.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, Search, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { BorrarConfirmando } from '../../componentes/Borrar'
import { api, ErrorApi, LINEAS_SERVICIO, MODOS_PRECIO, type ServicioBase, type SugerenciaServicio } from '../../lib/api'
import { eur } from '../../lib/formato'

const LIMITE = 40
const VACIO: Omit<ServicioBase, 'id'> = { codigo: '', linea: 'ELE', area: '', familia: '', subarea: '', nombre: '', descripcion: '', unidad: 'ud', precio_unitario: 0, importe_minimo: 0, modo_precio: 'FIJO', palabras_clave: '', notas_ia: '', lleva_material: false, estado: 'ACTIVO' }
const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')

/** «2026-11-12 18:51:20» → «12 nov 2026, 18:51». La hora es la del servidor (la de la empresa): no se convierte. */
function fechaHora(t: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(t)
  if (!m) return t
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  return `${Number(m[3])} ${meses[Number(m[2]) - 1]} ${m[1]}, ${m[4]}:${m[5]}`
}

export function Servicios() {
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [q, setQ] = useState('')
  const [linea, setLinea] = useState('')
  const [estado, setEstado] = useState('ACTIVO')
  const [pagina, setPagina] = useState(1)
  const [orden, setOrden] = useState<'recientes' | 'codigo'>('recientes')   // lo último que se subió, primero
  const [reciente, setReciente] = useState<number | null>(null)   // el servicio que se acaba de guardar: sale marcado de azul
  const [editando, setEditando] = useState<ServicioBase | 'nuevo' | null>(null)

  // La búsqueda se lanza al dejar de escribir
  useEffect(() => { const t = setTimeout(() => { setQ(texto.trim()); setPagina(1) }, 350); return () => clearTimeout(t) }, [texto])

  const lista = useQuery({
    queryKey: ['servicios-base', q, linea, estado, pagina, orden],
    queryFn: () => api<{ total: number; servicios: ServicioBase[] }>(`base/servicios?limite=${LIMITE}&pagina=${pagina}&q=${encodeURIComponent(q)}&linea=${linea}&estado=${estado}&orden=${orden}`),
    placeholderData: keepPreviousData,
  })
  const refrescar = () => qc.invalidateQueries({ queryKey: ['servicios-base'] })

  const cambiarEstado = useMutation({
    mutationFn: ({ id, estado: e }: { id: number; estado: string }) => api('base/servicios/' + id, { metodo: 'PATCH', cuerpo: { estado: e } }),
    onSuccess: () => { toast.success('Estado cambiado'); refrescar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const borrar = useMutation({
    mutationFn: (s: ServicioBase) => api('base/servicios/' + s.id, { metodo: 'DELETE' }),
    onSuccess: () => { toast.success('Servicio eliminado'); refrescar() },
    onError: (e, s) => {
      // Si sale en presupuestos no se puede borrar: se ofrece desactivarlo
      if (e instanceof ErrorApi && e.status === 409) toast.error(e.message, { duration: 9000, action: { label: 'Desactivar', onClick: () => cambiarEstado.mutate({ id: s.id, estado: 'INACTIVO' }) } })
      else toast.error(mensaje(e))
    },
  })

  const total = lista.data?.total ?? 0
  const paginas = Math.max(1, Math.ceil(total / LIMITE))

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
          <input className={entradaClase + ' !py-2 pl-9'} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, código o palabra clave…" aria-label="Buscar servicios" />
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:contents">
          <select value={linea} onChange={(e) => { setLinea(e.target.value); setPagina(1) }} className="min-w-0 rounded-xl border border-gris-200 bg-white px-3 py-2 text-sm font-semibold" aria-label="Línea">
            <option value="">Todas las líneas</option>
            {Object.entries(LINEAS_SERVICIO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <select value={estado} onChange={(e) => { setEstado(e.target.value); setPagina(1) }} className="min-w-0 rounded-xl border border-gris-200 bg-white px-3 py-2 text-sm font-semibold" aria-label="Estado">
            <option value="ACTIVO">Activos</option><option value="INACTIVO">Desactivados</option><option value="">Todos</option>
          </select>
          <select value={orden} onChange={(e) => { setOrden(e.target.value as 'recientes' | 'codigo'); setPagina(1); setReciente(null) }} className="col-span-2 min-w-0 rounded-xl border border-gris-200 bg-white px-3 py-2 text-sm font-semibold sm:col-span-1" aria-label="Orden">
            <option value="recientes">Los últimos subidos primero</option><option value="codigo">Por línea y código</option>
          </select>
        </div>
        <Boton icono={<Plus className="size-4" />} className="w-full !px-4 !py-2 text-sm sm:w-auto" onClick={() => setEditando('nuevo')}>Nuevo servicio</Boton>
      </div>

      <Tarjeta className="mt-4 overflow-hidden">
        {lista.isLoading && <Cargando />}
        {lista.error && <div className="p-4"><Aviso>{mensaje(lista.error)}</Aviso></div>}
        {lista.data?.servicios.length === 0 && <p className="p-10 text-center text-sm text-gris-500">No hay servicios con ese filtro.</p>}
        <ul className={clsx('divide-y divide-gris-100 transition-opacity', lista.isPlaceholderData && 'opacity-60')}>
          {lista.data?.servicios.map((s) => (
            <li key={s.id} className={clsx('flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-5', s.estado === 'INACTIVO' && 'bg-gris-50', s.id === reciente && 'bg-azul-50 shadow-[inset_4px_0_0_0_var(--color-azul-500)]')}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className={clsx('font-semibold leading-snug', s.estado === 'INACTIVO' && 'text-gris-500 line-through')}>{s.nombre}</span>
                  {s.estado === 'INACTIVO' && <span className="rounded-full bg-gris-200 px-2 py-0.5 text-[11px] font-semibold text-gris-600">Desactivado</span>}
                  {s.id === reciente && <span className="inline-flex items-center gap-1 rounded-full bg-azul-500 px-2 py-0.5 text-[11px] font-bold text-white"><Check className="size-3" strokeWidth={3} /> Guardado ahora</span>}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gris-400">
                  <code className="text-gris-500">{s.codigo}</code>
                  <span className="rounded bg-azul-50 px-1.5 py-0.5 font-semibold text-azul-600">{LINEAS_SERVICIO[s.linea] ?? s.linea}</span>
                  {s.familia && <span>{s.familia}</span>}
                </div>
                {s.creado && <div className="mt-0.5 text-[11px] text-gris-400">Subido el {fechaHora(s.creado)}{s.modificado && s.modificado !== s.creado ? ` · modificado el ${fechaHora(s.modificado)}` : ''}</div>}
              </div>
              {/* En el móvil el precio y los botones van en una fila debajo del nombre */}
              <div className="flex items-center justify-between gap-3 sm:contents">
              <div className="shrink-0 sm:text-right">
                <div className="cifras font-semibold">{eur(s.precio_unitario)} <span className="text-xs font-normal text-gris-400">/ {s.unidad}</span></div>
                {s.modo_precio !== 'FIJO' && <div className="text-[11px] font-semibold text-amarillo-600">{s.modo_precio}</div>}
              </div>
              <div className="flex shrink-0 items-center">
                <button type="button" onClick={() => setEditando(s)} className="grid size-9 place-items-center rounded-lg text-gris-400 transition hover:bg-azul-50 hover:text-azul-600" title="Editar" aria-label={'Editar ' + s.nombre}><Pencil className="size-4" /></button>
                <BorrarConfirmando soloIcono titulo={'Eliminar ' + s.nombre} cargando={borrar.isPending && borrar.variables?.id === s.id} alBorrar={() => borrar.mutate(s)} />
              </div>
              </div>
            </li>
          ))}
        </ul>
      </Tarjeta>

      {total > 0 && (
        <div className="mt-3 flex items-center justify-between text-sm text-gris-500">
          <span className="cifras">{(pagina - 1) * LIMITE + 1}–{Math.min(pagina * LIMITE, total)} de {total}</span>
          <div className="flex gap-1">
            <Boton variante="secundario" className="!px-3 !py-1.5 text-sm" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)} aria-label="Anterior"><ChevronLeft className="size-4" /></Boton>
            <Boton variante="secundario" className="!px-3 !py-1.5 text-sm" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)} aria-label="Siguiente"><ChevronRight className="size-4" /></Boton>
          </div>
        </div>
      )}

      <AnimatePresence>
        {editando && <FormServicio servicio={editando === 'nuevo' ? null : editando} alCerrar={() => setEditando(null)} alGuardar={(s) => {
          const nuevo = editando === 'nuevo'
          setEditando(null)
          setReciente(s.id)   // marcado de azul: «esto es lo que acabas de guardar»
          if (nuevo) { setTexto(''); setQ(''); setLinea(''); setEstado(s.estado === 'ACTIVO' ? 'ACTIVO' : ''); setOrden('recientes'); setPagina(1); window.scrollTo({ top: 0, behavior: 'smooth' }) }
          refrescar()
        }} />}
      </AnimatePresence>
    </div>
  )
}

/**
 * El formulario de un servicio (nuevo o existente), compacto: los datos de siempre a la vista y el resto en «Más opciones». «inicial» rellena de antemano los datos
 * de uno nuevo (p. ej. al crearlo desde una línea de presupuesto). En un servicio nuevo ayuda a poner el código (MO-LÍNEA-TIPO-NÚMERO) según la línea y el nombre.
 */
export function FormServicio({ servicio, inicial, alCerrar, alGuardar }: { servicio: ServicioBase | null; inicial?: Partial<ServicioBase>; alCerrar: () => void; alGuardar: (s: ServicioBase) => void }) {
  const [d, setD] = useState<Omit<ServicioBase, 'id'>>(servicio ? { ...servicio } : { ...VACIO, ...inicial })
  const [precio, setPrecio] = useState(String(servicio?.precio_unitario ?? inicial?.precio_unitario ?? ''))
  const [minimo, setMinimo] = useState(String(servicio?.importe_minimo ?? '0'))
  const [error, setError] = useState('')
  const [mas, setMas] = useState(() => !!servicio && !!(servicio.palabras_clave || servicio.familia || servicio.subarea || servicio.notas_ia || servicio.lleva_material || Number(servicio.importe_minimo) > 0))
  const [codigoPropio, setCodigoPropio] = useState(!!servicio || !!inicial?.codigo)   // si la persona escribe o elige el código, deja de proponerse solo
  const [nombreQ, setNombreQ] = useState(d.nombre.trim())
  const [familiaQ, setFamiliaQ] = useState((d.familia ?? '').trim())
  useEffect(() => { const t = setTimeout(() => { setNombreQ(d.nombre.trim()); setFamiliaQ((d.familia ?? '').trim()) }, 350); return () => clearTimeout(t) }, [d.nombre, d.familia])

  const sug = useQuery({
    queryKey: ['servicios-base', 'sugerencia', d.linea, nombreQ, familiaQ],
    enabled: !servicio,
    queryFn: () => api<SugerenciaServicio>(`base/servicios/sugerencia?linea=${d.linea}&nombre=${encodeURIComponent(nombreQ)}&familia=${encodeURIComponent(familiaQ)}`),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  const ayuda = sug.data
  useEffect(() => {
    if (servicio || codigoPropio || !ayuda) return
    setD((x) => (x.codigo === (ayuda.sugerido?.codigo ?? '') ? x : { ...x, codigo: ayuda.sugerido?.codigo ?? '' }))
  }, [ayuda, codigoPropio, servicio])

  const guardar = useMutation({
    mutationFn: () => {
      const cuerpo = { ...d, precio_unitario: precio, importe_minimo: minimo }
      return servicio ? api<{ servicio: ServicioBase }>('base/servicios/' + servicio.id, { metodo: 'PATCH', cuerpo }) : api<{ servicio: ServicioBase }>('base/servicios', { metodo: 'POST', cuerpo })
    },
    onSuccess: (r) => { toast.success(servicio ? 'Servicio guardado' : 'Servicio añadido'); alGuardar(r.servicio) },
    onError: (e) => setError(mensaje(e)),
  })
  const campo = (k: keyof typeof d) => ({ value: String(d[k] ?? ''), onChange: (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }) })
  const compacto = entradaClase + ' !py-1.5 !text-sm'
  const ejemploNombre = ayuda?.sugerido ? ayuda.tipos.find((t) => t.segmento === ayuda.sugerido?.segmento)?.ejemplo : ayuda?.tipos[0]?.ejemplo

  return (
    <motion.div className="fixed inset-0 z-40 grid place-items-center bg-azul-900/50 p-2 backdrop-blur-sm sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) alCerrar() }}>
      <motion.form initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, opacity: 0 }} onSubmit={(e: FormEvent) => { e.preventDefault(); setError(''); guardar.mutate() }}
        className="flex max-h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-flota">
        <div className="flex items-start justify-between gap-4 px-5 pt-4 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-extrabold">{servicio ? 'Editar servicio' : 'Nuevo servicio'}</h2>
            <p className="text-xs text-gris-500">Lo que guardes lo usa el cálculo desde ese momento. Los presupuestos ya hechos no cambian hasta que los recalcules.</p>
          </div>
          <button type="button" onClick={alCerrar} className="rounded-lg p-1.5 text-gris-400 hover:bg-gris-100" aria-label="Cerrar"><X className="size-5" /></button>
        </div>

        {/* El cuerpo se desplaza; los botones de abajo se quedan siempre a la vista */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3 sm:px-6">
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">
            <Etiq t={servicio ? 'Código (único)' : 'Código (único, se pone solo)'} ancho="col-span-2">
              <input className={compacto + ' uppercase'} value={d.codigo} onChange={(e) => { setCodigoPropio(true); setD({ ...d, codigo: e.target.value }) }} placeholder={servicio ? 'MO-ELE-XXX-001' : 'Se pone solo al escribir el nombre'} required={!!servicio} />
            </Etiq>
            <Etiq t="Línea"><select className={compacto} {...campo('linea')} onChange={(e) => setD({ ...d, linea: e.target.value })}>{Object.entries(LINEAS_SERVICIO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Etiq>
            <Etiq t="Estado"><select className={compacto} {...campo('estado')}><option value="ACTIVO">Activo</option><option value="INACTIVO">Desactivado</option></select></Etiq>

            {!servicio && ayuda && (
              <div className="col-span-full -mt-1 rounded-xl bg-azul-50/60 px-3 py-2 text-xs text-gris-600">
                <p>
                  <strong className="text-azul-700">Cómo se forma el código:</strong> <code className="font-semibold">MO-{d.linea}-TIPO-NÚMERO</code>. El <em>tipo</em> son 3 letras del trabajo (INS = instalación, DES = desmontaje, MAN = mantenimiento…) y el <em>número</em> es el siguiente libre.
                  {ayuda.sugerido && <> {ayuda.sugerido.origen === 'parecidos' ? 'Propuesto por cómo se llaman los servicios parecidos de esta línea.' : 'Tipo nuevo en esta línea: propuesto con las iniciales del nombre.'}</>}
                  {!ayuda.sugerido && <> Escribe el nombre y se propone el código.</>}
                </p>
                {ayuda.tipos.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <span className="text-gris-500">Tipos de esta línea:</span>
                    {ayuda.tipos.map((t) => (
                      <button key={t.segmento} type="button" title={`${t.ejemplo}${t.total > 1 ? ` y ${t.total - 1} más` : ''}`} onClick={() => { setCodigoPropio(true); setD({ ...d, codigo: t.siguiente }) }}
                        className={clsx('rounded-md border px-1.5 py-0.5 font-semibold transition', d.codigo.startsWith(ayuda.prefijo + t.segmento + '-') ? 'border-azul-500 bg-azul-500 text-white' : 'border-gris-200 bg-white text-gris-700 hover:border-azul-400')}>{t.segmento}<span className="ml-1 font-normal opacity-70">{t.total}</span></button>
                    ))}
                  </div>
                )}
                {ayuda.parecidos.length > 0 && (
                  <ul className="mt-1.5 grid gap-0.5 text-gris-500">
                    {ayuda.parecidos.map((p) => <li key={p.codigo} className="truncate"><code className="text-gris-700">{p.codigo}</code> · {p.nombre}</li>)}
                  </ul>
                )}
                {codigoPropio && ayuda.sugerido && d.codigo !== ayuda.sugerido.codigo && (
                  <button type="button" onClick={() => { setCodigoPropio(false); setD({ ...d, codigo: ayuda.sugerido!.codigo }) }} className="mt-1.5 font-semibold text-azul-600 hover:underline">Usar el propuesto: {ayuda.sugerido.codigo}</button>
                )}
              </div>
            )}

            <Etiq t="Nombre" ancho="col-span-full">
              <input className={compacto} {...campo('nombre')} required placeholder={ejemploNombre ? `Como saldrá en el presupuesto. Por ejemplo: ${ejemploNombre}` : 'Como saldrá en el presupuesto'} />
              {!servicio && ayuda?.repetido && <p className="mt-1 rounded-lg bg-amarillo-100/70 px-2.5 py-1 text-xs font-semibold text-[#7a4e00]">Ya existe un servicio con ese nombre: {ayuda.repetido.codigo}. Revisa que no lo estés repitiendo.</p>}
            </Etiq>
            <Etiq t="Descripción (qué incluye)" ancho="col-span-full"><textarea rows={2} className={compacto + ' min-h-0 resize-y'} {...campo('descripcion')} placeholder="Qué incluye este servicio" /></Etiq>

            <Etiq t="Precio (€, sin IVA)"><input className={compacto} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} required placeholder="0,00" /></Etiq>
            <Etiq t="Unidad"><input className={compacto} list="unidades" {...campo('unidad')} /><datalist id="unidades">{['ud', 'm', 'h', 'servicio', 'm²', 'módulo', 'punto', 'zona'].map((u) => <option key={u} value={u} />)}</datalist></Etiq>
            <Etiq t="Cómo se cobra" ancho="col-span-2"><select className={compacto} {...campo('modo_precio')}>{MODOS_PRECIO.map((m) => <option key={m} value={m}>{m}</option>)}</select></Etiq>

            <button type="button" onClick={() => setMas(!mas)} aria-expanded={mas} className="col-span-full flex items-center gap-1 text-xs font-bold text-azul-600 hover:underline">
              <ChevronDown className={clsx('size-4 transition-transform', mas && 'rotate-180')} /> {mas ? 'Menos opciones' : 'Más opciones: palabras clave, familia, importe mínimo, notas para la IA…'}
            </button>
            {mas && (
              <>
                <Etiq t="Palabras clave (separadas por |)" ancho="col-span-full"><input className={compacto} {...campo('palabras_clave')} placeholder="cambiar cuadro|renovar cuadro|sustituir cuadro" /></Etiq>
                <Etiq t="Familia" ancho="col-span-2"><input className={compacto} {...campo('familia')} /></Etiq>
                <Etiq t="Subárea" ancho="col-span-2"><input className={compacto} {...campo('subarea')} /></Etiq>
                <Etiq t="Importe mínimo (€)" ancho="col-span-1"><input className={compacto} inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} /></Etiq>
                <label className="col-span-1 flex items-end gap-2 pb-2 text-sm sm:col-span-3"><input type="checkbox" checked={d.lleva_material} onChange={(e) => setD({ ...d, lleva_material: e.target.checked })} /> Lleva material aparte</label>
                <Etiq t="Notas para la IA (cuándo elegirlo, qué no incluye)" ancho="col-span-full"><textarea rows={2} className={compacto + ' min-h-0 resize-y'} {...campo('notas_ia')} /></Etiq>
              </>
            )}
          </div>
          {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}
        </div>

        <div className="flex justify-end gap-2 border-t border-gris-100 bg-white px-5 py-3 sm:px-6">
          <Boton type="button" variante="suave" className="!py-2 text-sm" onClick={alCerrar}>Cancelar</Boton>
          <Boton type="submit" className="!py-2 text-sm" cargando={guardar.isPending}>{servicio ? 'Guardar cambios' : 'Añadir servicio'}</Boton>
        </div>
      </motion.form>
    </motion.div>
  )
}

/** Etiqueta de un campo del formulario. Va FUERA del formulario: si se creara dentro, con cada letra se volvería a montar y la caja perdería el foco. */
function Etiq({ t, children, ancho }: { t: string; children: ReactNode; ancho?: string }) {
  return <label className={clsx('block text-xs font-semibold text-gris-600', ancho)}>{t}<div className="mt-0.5">{children}</div></label>
}

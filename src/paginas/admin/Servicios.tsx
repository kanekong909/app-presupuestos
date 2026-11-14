// BASE DE SERVICIOS — ver, buscar, añadir, editar y borrar los servicios que usa el cálculo.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { BorrarConfirmando } from '../../componentes/Borrar'
import { api, ErrorApi, LINEAS_SERVICIO, MODOS_PRECIO, type ServicioBase } from '../../lib/api'
import { eur } from '../../lib/formato'

const LIMITE = 40
const VACIO: Omit<ServicioBase, 'id'> = { codigo: '', linea: 'ELE', area: '', familia: '', subarea: '', nombre: '', descripcion: '', unidad: 'ud', precio_unitario: 0, importe_minimo: 0, modo_precio: 'FIJO', palabras_clave: '', notas_ia: '', lleva_material: false, estado: 'ACTIVO' }
const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')

export function Servicios() {
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [q, setQ] = useState('')
  const [linea, setLinea] = useState('')
  const [estado, setEstado] = useState('ACTIVO')
  const [pagina, setPagina] = useState(1)
  const [editando, setEditando] = useState<ServicioBase | 'nuevo' | null>(null)

  // La búsqueda se lanza al dejar de escribir
  useEffect(() => { const t = setTimeout(() => { setQ(texto.trim()); setPagina(1) }, 350); return () => clearTimeout(t) }, [texto])

  const lista = useQuery({
    queryKey: ['servicios-base', q, linea, estado, pagina],
    queryFn: () => api<{ total: number; servicios: ServicioBase[] }>(`base/servicios?limite=${LIMITE}&pagina=${pagina}&q=${encodeURIComponent(q)}&linea=${linea}&estado=${estado}`),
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
        </div>
        <Boton icono={<Plus className="size-4" />} className="w-full !px-4 !py-2 text-sm sm:w-auto" onClick={() => setEditando('nuevo')}>Nuevo servicio</Boton>
      </div>

      <Tarjeta className="mt-4 overflow-hidden">
        {lista.isLoading && <Cargando />}
        {lista.error && <div className="p-4"><Aviso>{mensaje(lista.error)}</Aviso></div>}
        {lista.data?.servicios.length === 0 && <p className="p-10 text-center text-sm text-gris-500">No hay servicios con ese filtro.</p>}
        <ul className={clsx('divide-y divide-gris-100 transition-opacity', lista.isPlaceholderData && 'opacity-60')}>
          {lista.data?.servicios.map((s) => (
            <li key={s.id} className={clsx('flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-5', s.estado === 'INACTIVO' && 'bg-gris-50')}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className={clsx('font-semibold leading-snug', s.estado === 'INACTIVO' && 'text-gris-500 line-through')}>{s.nombre}</span>
                  {s.estado === 'INACTIVO' && <span className="rounded-full bg-gris-200 px-2 py-0.5 text-[11px] font-semibold text-gris-600">Desactivado</span>}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gris-400">
                  <code className="text-gris-500">{s.codigo}</code>
                  <span className="rounded bg-azul-50 px-1.5 py-0.5 font-semibold text-azul-600">{LINEAS_SERVICIO[s.linea] ?? s.linea}</span>
                  {s.familia && <span>{s.familia}</span>}
                </div>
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
        {editando && <FormServicio servicio={editando === 'nuevo' ? null : editando} alCerrar={() => setEditando(null)} alGuardar={() => { setEditando(null); refrescar() }} />}
      </AnimatePresence>
    </div>
  )
}

/** El formulario de un servicio (nuevo o existente). «inicial» rellena de antemano los datos de uno nuevo (p. ej. al crearlo desde una línea de presupuesto). */
export function FormServicio({ servicio, inicial, alCerrar, alGuardar }: { servicio: ServicioBase | null; inicial?: Partial<ServicioBase>; alCerrar: () => void; alGuardar: (s: ServicioBase) => void }) {
  const [d, setD] = useState<Omit<ServicioBase, 'id'>>(servicio ? { ...servicio } : { ...VACIO, ...inicial })
  const [precio, setPrecio] = useState(String(servicio?.precio_unitario ?? inicial?.precio_unitario ?? ''))
  const [minimo, setMinimo] = useState(String(servicio?.importe_minimo ?? '0'))
  const [error, setError] = useState('')
  const guardar = useMutation({
    mutationFn: () => {
      const cuerpo = { ...d, precio_unitario: precio, importe_minimo: minimo }
      return servicio ? api<{ servicio: ServicioBase }>('base/servicios/' + servicio.id, { metodo: 'PATCH', cuerpo }) : api<{ servicio: ServicioBase }>('base/servicios', { metodo: 'POST', cuerpo })
    },
    onSuccess: (r) => { toast.success(servicio ? 'Servicio guardado' : 'Servicio añadido'); alGuardar(r.servicio) },
    onError: (e) => setError(mensaje(e)),
  })
  const campo = (k: keyof typeof d) => ({ value: String(d[k] ?? ''), onChange: (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }) })
  const Etiq = ({ t, children, ancho }: { t: string; children: ReactNode; ancho?: string }) => <label className={clsx('block text-xs font-semibold text-gris-600', ancho)}>{t}<div className="mt-1">{children}</div></label>

  return (
    <motion.div className="fixed inset-0 z-40 grid place-items-start overflow-y-auto bg-azul-900/50 p-3 backdrop-blur-sm sm:place-items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) alCerrar() }}>
      <motion.form initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, opacity: 0 }} onSubmit={(e: FormEvent) => { e.preventDefault(); setError(''); guardar.mutate() }}
        className="w-full max-w-2xl rounded-3xl bg-white p-5 shadow-flota sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-extrabold">{servicio ? 'Editar servicio' : 'Nuevo servicio'}</h2>
            <p className="text-xs text-gris-500">Lo que guardes lo usa el cálculo desde ese momento. Los presupuestos ya hechos no cambian hasta que los recalcules.</p>
          </div>
          <button type="button" onClick={alCerrar} className="rounded-lg p-1.5 text-gris-400 hover:bg-gris-100" aria-label="Cerrar"><X className="size-5" /></button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Etiq t="Código (único)"><input className={entradaClase + ' !py-2 uppercase'} {...campo('codigo')} placeholder="MO-ELE-XXX-001" required autoFocus={!servicio} /></Etiq>
          <Etiq t="Línea"><select className={entradaClase + ' !py-2'} {...campo('linea')}>{Object.entries(LINEAS_SERVICIO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Etiq>
          <Etiq t="Nombre" ancho="sm:col-span-2"><input className={entradaClase + ' !py-2'} {...campo('nombre')} required placeholder="Como saldrá en el presupuesto" /></Etiq>
          <Etiq t="Descripción" ancho="sm:col-span-2"><textarea className={entradaClase + ' !py-2 min-h-20'} {...campo('descripcion')} placeholder="Qué incluye" /></Etiq>
          <Etiq t="Precio (€, sin IVA)"><input className={entradaClase + ' !py-2'} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} required placeholder="0,00" /></Etiq>
          <Etiq t="Unidad"><input className={entradaClase + ' !py-2'} list="unidades" {...campo('unidad')} /><datalist id="unidades">{['ud', 'm', 'h', 'servicio', 'm²', 'módulo', 'punto', 'zona'].map((u) => <option key={u} value={u} />)}</datalist></Etiq>
          <Etiq t="Cómo se cobra"><select className={entradaClase + ' !py-2'} {...campo('modo_precio')}>{MODOS_PRECIO.map((m) => <option key={m} value={m}>{m}</option>)}</select></Etiq>
          <Etiq t="Importe mínimo (€)"><input className={entradaClase + ' !py-2'} inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} /></Etiq>
          <Etiq t="Palabras clave (separadas por |)" ancho="sm:col-span-2"><input className={entradaClase + ' !py-2'} {...campo('palabras_clave')} placeholder="cambiar cuadro|renovar cuadro|sustituir cuadro" /></Etiq>
          <Etiq t="Familia"><input className={entradaClase + ' !py-2'} {...campo('familia')} /></Etiq>
          <Etiq t="Subárea"><input className={entradaClase + ' !py-2'} {...campo('subarea')} /></Etiq>
          <Etiq t="Notas para la IA (cuándo elegirlo, qué no incluye)" ancho="sm:col-span-2"><textarea className={entradaClase + ' !py-2 min-h-16'} {...campo('notas_ia')} /></Etiq>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.lleva_material} onChange={(e) => setD({ ...d, lleva_material: e.target.checked })} /> Lleva material aparte</label>
          <Etiq t="Estado"><select className={entradaClase + ' !py-2'} {...campo('estado')}><option value="ACTIVO">Activo</option><option value="INACTIVO">Desactivado (no se ofrece)</option></select></Etiq>
        </div>

        {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
        <div className="mt-6 flex justify-end gap-2">
          <Boton type="button" variante="suave" onClick={alCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={guardar.isPending}>{servicio ? 'Guardar cambios' : 'Añadir servicio'}</Boton>
        </div>
      </motion.form>
    </motion.div>
  )
}

// TRABAJOS TIPO — partidas unificadas guardadas para reutilizarlas en otros presupuestos. Se crean desde una partida unificada («Guardar como trabajo tipo»).
import { clsx } from 'clsx'
import { AlertTriangle, Check, ChevronDown, Package, Pencil, Plus, Repeat2, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { BorrarConfirmando } from '../../componentes/Borrar'
import { api, ErrorApi, type TrabajoTipo } from '../../lib/api'
import { eur, fecha } from '../../lib/formato'
import { AnadirLinea, BuscadorElemento } from '../PresupuestoPagina'

const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')

export function TrabajosTipo() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['trabajos-tipo'], queryFn: () => api<{ trabajos: TrabajoTipo[] }>('trabajos-tipo') })
  const refrescar = () => qc.invalidateQueries({ queryKey: ['trabajos-tipo'] })
  return (
    <div className="grid gap-4">
      <Tarjeta className="p-5">
        <h2 className="font-display text-lg font-bold">Trabajos tipo</h2>
        <p className="mt-1 max-w-2xl text-sm text-gris-500">Partidas unificadas guardadas para usarlas en cualquier presupuesto con un clic («Trabajo tipo» en la pantalla del presupuesto). Se crean desde una partida unificada con <strong>«Guardar como trabajo tipo»</strong>. Al usarlos, los precios son los de ese día, no los de cuando se guardaron.</p>
      </Tarjeta>
      <Tarjeta className="overflow-hidden">
        {q.isLoading && <Cargando />}
        {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
        {q.data?.trabajos.length === 0 && <p className="p-8 text-center text-sm text-gris-500">Todavía no hay ninguno. Unifica partidas en un presupuesto y pulsa «Guardar como trabajo tipo».</p>}
        <ul className="divide-y divide-gris-100">
          {q.data?.trabajos.map((t) => <Fila key={t.id} t={t} alCambiar={refrescar} />)}
        </ul>
      </Tarjeta>
    </div>
  )
}

function Fila({ t, alCambiar }: { t: TrabajoTipo; alCambiar: () => void }) {
  const [editando, setEditando] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [titulo, setTitulo] = useState(t.titulo)
  const [desc, setDesc] = useState(t.descripcion ?? '')
  const cambiar = useMutation({
    mutationFn: () => api('trabajos-tipo/' + t.id, { metodo: 'PATCH', cuerpo: { titulo, descripcion: desc } }),
    onSuccess: () => { setEditando(false); toast.success('Guardado'); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const borrar = useMutation({ mutationFn: () => api('trabajos-tipo/' + t.id, { metodo: 'DELETE' }), onSuccess: () => { toast.success('Trabajo tipo eliminado'); alCambiar() }, onError: (e) => toast.error(mensaje(e)) })
  const faltan = t.lineas.filter((l) => !l.disponible)
  const [anadiendo, setAnadiendo] = useState<'PRODUCTO' | 'SERVICIO' | null>(null)
  const cambiarLinea = useMutation({
    mutationFn: ({ lid, cuerpo }: { lid: number; cuerpo: Record<string, unknown> }) => api(`trabajos-tipo/${t.id}/lineas/${lid}`, { metodo: 'PATCH', cuerpo }),
    onSuccess: () => { toast.success('Componente actualizado'); alCambiar() },
    onError: (e) => { toast.error(mensaje(e)); alCambiar() },
  })
  const quitarLinea = useMutation({
    mutationFn: (lid: number) => api(`trabajos-tipo/${t.id}/lineas/${lid}`, { metodo: 'DELETE' }),
    onSuccess: () => { toast.success('Componente quitado'); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const anadirLinea = useMutation({
    mutationFn: (cuerpo: Record<string, unknown>) => api(`trabajos-tipo/${t.id}/lineas`, { metodo: 'POST', cuerpo }),
    onSuccess: () => { toast.success('Componente añadido'); setAnadiendo(null); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })

  if (editando) {
    return (
      <li className="grid gap-2 px-5 py-4">
        <label className="text-xs font-semibold text-gris-600">Título<input className={entradaClase + ' mt-1 !py-2'} maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
        <label className="text-xs font-semibold text-gris-600">Descripción<textarea className={entradaClase + ' mt-1 min-h-20 !py-2'} maxLength={1000} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
        <div className="flex gap-2">
          <Boton className="!px-4 !py-2 text-sm" icono={<Check className="size-4" />} cargando={cambiar.isPending} disabled={!titulo.trim()} onClick={() => cambiar.mutate()}>Guardar</Boton>
          <Boton variante="suave" className="!px-3 !py-2" onClick={() => { setEditando(false); setTitulo(t.titulo); setDesc(t.descripcion ?? '') }} aria-label="Cancelar"><X className="size-4" /></Boton>
        </div>
      </li>
    )
  }
  return (
    <li className="px-4 py-4 text-sm sm:px-5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-full [overflow-wrap:anywhere] sm:basis-[14rem]">
          <div className="font-semibold">{t.titulo}</div>
          {t.descripcion && <p className="mt-0.5 text-gris-500">{t.descripcion}</p>}
          <div className="mt-1 text-xs text-gris-400">{t.lineas.length} componentes · {t.creado_por ? t.creado_por + ' · ' : ''}{fecha(t.created_at)}</div>
          {faltan.length > 0 && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-amarillo-600"><AlertTriangle className="size-3.5" /> {faltan.length === 1 ? 'Un componente ya no existe en el catálogo' : `${faltan.length} componentes ya no existen en el catálogo`}: se omitirán al usarlo.</p>}
        </div>
        {/* En el móvil el precio y los botones van en una fila debajo del título */}
        <div className="flex w-full items-center justify-between gap-3 sm:ml-auto sm:w-auto">
          <div className="cifras shrink-0 sm:text-right"><div className="font-display text-base font-extrabold">{eur(t.importe)}</div><div className="text-[11px] text-gris-400">precio de hoy</div></div>
          <div className="flex items-center">
            <button type="button" onClick={() => setEditando(true)} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-azul-50 hover:text-azul-600" aria-label={'Editar ' + t.titulo}><Pencil className="size-4" /></button>
            <BorrarConfirmando soloIcono titulo={'Eliminar ' + t.titulo} cargando={borrar.isPending} alBorrar={() => borrar.mutate()} className="!size-8" />
          </div>
        </div>
      </div>
      <button type="button" onClick={() => setAbierto(!abierto)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-azul-600 hover:underline">
        <ChevronDown className={clsx('size-3.5 transition-transform', abierto && 'rotate-180')} /> {abierto ? 'Ocultar componentes' : 'Ver componentes'}
      </button>
      {abierto && (
        <div className="mt-2">
          <ul className="divide-y divide-gris-100 rounded-xl border border-gris-200 bg-white">
            {t.lineas.map((l) => (
              <Componente key={l.id + ':' + l.concepto} l={l} unico={t.lineas.length <= 1} ocupado={cambiarLinea.isPending || quitarLinea.isPending}
                alCambiar={(cuerpo) => cambiarLinea.mutate({ lid: l.id, cuerpo })} alQuitar={() => quitarLinea.mutate(l.id)} />
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Plus className="size-3.5" />} onClick={() => setAnadiendo(anadiendo === 'PRODUCTO' ? null : 'PRODUCTO')}>Añadir material</Boton>
            <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Plus className="size-3.5" />} onClick={() => setAnadiendo(anadiendo === 'SERVICIO' ? null : 'SERVICIO')}>Añadir servicio</Boton>
          </div>
          {anadiendo && <div className="mt-2"><AnadirLinea tipo={anadiendo} ocupado={anadirLinea.isPending} alCerrar={() => setAnadiendo(null)} alAnadir={(c) => anadirLinea.mutate(c)} /></div>}
        </div>
      )}
    </li>
  )
}

/** Un componente del trabajo tipo: se puede cambiar la cantidad, la unidad, el precio (si es libre), el producto/servicio o quitarlo. */
function Componente({ l, unico, ocupado, alCambiar, alQuitar }: { l: TrabajoTipo['lineas'][number]; unico: boolean; ocupado: boolean; alCambiar: (c: Record<string, unknown>) => void; alQuitar: () => void }) {
  const [cant, setCant] = useState(String(l.cantidad))
  const [uni, setUni] = useState(l.unidad ?? '')
  const [precio, setPrecio] = useState(l.precio_unitario === null ? '' : String(l.precio_unitario))
  const [buscando, setBuscando] = useState(false)
  const num = (x: string) => Number(x.replace(',', '.'))
  const guardarCant = () => { const c = num(cant); if (c > 0 && c !== l.cantidad) alCambiar({ cantidad: c }); else setCant(String(l.cantidad)) }
  const guardarUni = () => { if (uni.trim() && uni.trim() !== (l.unidad ?? '')) alCambiar({ unidad: uni.trim() }); else setUni(l.unidad ?? '') }
  const guardarPrecio = () => { const p = num(precio); if (precio.trim() !== '' && p >= 0 && p !== l.precio_unitario) alCambiar({ precio_unitario: p }); else setPrecio(l.precio_unitario === null ? '' : String(l.precio_unitario)) }
  const alTeclear = (f: () => void) => (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); f() } }
  return (
    <li className={clsx('px-3 py-2', !l.disponible && 'bg-amarillo-50')}>
      <div className="flex flex-wrap items-center gap-2">
        {l.tipo === 'PRODUCTO' ? <Package className="size-4 shrink-0 text-azul-500" /> : <Wrench className="size-4 shrink-0 text-amarillo-600" />}
        <span className={clsx('min-w-0 flex-1 basis-48 leading-snug', !l.disponible && 'text-amarillo-600')}>{l.concepto}{!l.disponible && ' (ya no está en el catálogo)'}{l.libre && <span className="ml-1 rounded bg-gris-100 px-1.5 py-0.5 text-[10px] font-bold text-gris-500">LIBRE</span>}</span>
        <input aria-label="Cantidad" className={entradaClase + ' !w-20 !py-1 text-right'} inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} onBlur={guardarCant} onKeyDown={alTeclear(guardarCant)} />
        <input aria-label="Unidad" className={entradaClase + ' !w-16 !py-1'} maxLength={20} value={uni} onChange={(e) => setUni(e.target.value)} onBlur={guardarUni} onKeyDown={alTeclear(guardarUni)} />
        {l.libre && <input aria-label="Precio unitario (sin IVA)" className={entradaClase + ' !w-24 !py-1 text-right'} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} onBlur={guardarPrecio} onKeyDown={alTeclear(guardarPrecio)} placeholder="€/ud" />}
        {/* Importe y botones juntos, a la derecha: en el móvil no se descuelgan en líneas sueltas */}
        <div className="ml-auto flex items-center gap-1">
          <span className="cifras w-20 shrink-0 text-right font-semibold">{l.disponible ? eur(l.importe) : '—'}</span>
          {!l.libre && <button type="button" onClick={() => setBuscando(!buscando)} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-azul-50 hover:text-azul-600" aria-label={'Cambiar ' + l.concepto} title="Cambiar por otro"><Repeat2 className="size-4" /></button>}
          <button type="button" disabled={unico || ocupado} onClick={alQuitar} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-rojo-50 hover:text-rojo disabled:opacity-30" aria-label={'Quitar ' + l.concepto} title={unico ? 'Tiene que quedar al menos un componente' : 'Quitar'}><X className="size-4" /></button>
        </div>
      </div>
      {buscando && <BuscadorElemento tipo={l.tipo} inicial={l.concepto.split(' ').slice(0, 3).join(' ')} alCerrar={() => setBuscando(false)} alElegir={(c) => { setBuscando(false); alCambiar({ elegir: { fuente: c.fuente, id: c.id } }) }} />}
    </li>
  )
}

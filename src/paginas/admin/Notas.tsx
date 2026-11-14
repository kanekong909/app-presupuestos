// NOTAS Y CONDICIONES (biblioteca) — los textos que salen en el PDF para dejar claro el alcance, lo que no se incluye y las condiciones del servicio.
// «Se añade sola»: entra en los presupuestos de esos tipos de trabajo al calcularlos. «La elijo yo»: se ofrece para añadirla con un clic.
import { clsx } from 'clsx'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { Confirmar } from '../../componentes/Confirmar'
import { api, ErrorApi, LINEAS_SERVICIO, type Nota } from '../../lib/api'

const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')
const vacia = { titulo: '', texto: '', modo: 'manual' as Nota['modo'], areas: [] as string[], activa: true }

export function Notas() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['notas', 'todas'], queryFn: () => api<{ notas: Nota[] }>('notas') })
  const [editando, setEditando] = useState<number | 'nueva' | null>(null)
  const [borrar, setBorrar] = useState<Nota | null>(null)
  const refrescar = () => { qc.invalidateQueries({ queryKey: ['notas'] }) }
  const eliminar = useMutation({
    mutationFn: (id: number) => api('notas/' + id, { metodo: 'DELETE' }),
    onSuccess: () => { refrescar(); setBorrar(null); toast.success('Nota eliminada de la biblioteca') },
    onError: (e) => toast.error(mensaje(e)),
  })

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">Notas y condiciones</h2>
          <p className="mt-1 max-w-2xl text-sm text-gris-500">Textos que salen en el PDF del cliente. Las <strong>automáticas</strong> se añaden solas a los presupuestos de su tipo de trabajo; las <strong>manuales</strong> se eligen en cada presupuesto. Cambiar una nota aquí no cambia los presupuestos que ya la tienen.</p>
        </div>
        {editando === null && <Boton onClick={() => setEditando('nueva')} icono={<Plus className="size-4" />}>Nueva nota</Boton>}
      </div>

      {editando === 'nueva' && <div className="mt-4"><Formulario inicial={vacia} alCerrar={() => setEditando(null)} alGuardar={refrescar} /></div>}
      {q.isLoading && <Cargando />}
      {q.error && <div className="mt-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
      {q.data?.notas.length === 0 && editando !== 'nueva' && <p className="mt-6 rounded-xl bg-gris-50 p-6 text-center text-sm text-gris-500">Todavía no hay notas. Crea la primera con «Nueva nota».</p>}

      <div className="mt-4 flex flex-col gap-3">
        {q.data?.notas.map((n) => editando === n.id
          ? <Formulario key={n.id} id={n.id} inicial={{ titulo: n.titulo, texto: n.texto, modo: n.modo, areas: n.areas, activa: n.activa }} alCerrar={() => setEditando(null)} alGuardar={refrescar} />
          : (
            <Tarjeta key={n.id} className={clsx('p-4', !n.activa && 'opacity-60')}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-full sm:basis-0 [overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold">{n.titulo}</h3>
                    <span className={clsx('rounded-full px-2 py-0.5 text-[11px] font-bold', n.modo === 'auto' ? 'bg-azul-50 text-azul-700' : 'bg-gris-100 text-gris-600')}>{n.modo === 'auto' ? 'Se añade sola' : 'La elijo yo'}</span>
                    <span className="rounded-full bg-gris-100 px-2 py-0.5 text-[11px] font-semibold text-gris-600">{n.areas.length ? n.areas.map((a) => LINEAS_SERVICIO[a] ?? a).join(' · ') : 'Todos los trabajos'}</span>
                    {!n.activa && <span className="rounded-full bg-amarillo-100 px-2 py-0.5 text-[11px] font-bold text-amarillo-600">Desactivada</span>}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-gris-600">{n.texto}</p>
                </div>
                <div className="flex w-full justify-end gap-1 border-t border-gris-100 pt-2 sm:w-auto sm:border-0 sm:pt-0">
                  <Boton variante="suave" className="!px-3 !py-2 text-sm" icono={<Pencil className="size-4" />} onClick={() => setEditando(n.id)}>Editar</Boton>
                  <Boton variante="suave" className="!px-3 !py-2 text-sm hover:!text-rojo" icono={<Trash2 className="size-4" />} onClick={() => setBorrar(n)} aria-label={`Borrar la nota ${n.titulo}`} />
                </div>
              </div>
            </Tarjeta>
          ))}
      </div>

      <Confirmar abierto={!!borrar} titulo="¿Borrar esta nota?" tono="peligro" textoConfirmar="Borrar" cargando={eliminar.isPending} alCancelar={() => setBorrar(null)} alConfirmar={() => borrar && eliminar.mutate(borrar.id)}>
        «{borrar?.titulo}» se quita de la biblioteca. Los presupuestos que ya la tienen la conservan.
      </Confirmar>
    </div>
  )
}

function Formulario({ id, inicial, alCerrar, alGuardar }: { id?: number; inicial: typeof vacia; alCerrar: () => void; alGuardar: () => void }) {
  const [d, setD] = useState(inicial)
  const guardar = useMutation({
    mutationFn: () => api(id ? 'notas/' + id : 'notas', { metodo: id ? 'PATCH' : 'POST', cuerpo: d }),
    onSuccess: () => { alGuardar(); alCerrar(); toast.success(id ? 'Nota guardada' : 'Nota creada') },
    onError: (e) => toast.error(mensaje(e)),
  })
  const alternar = (a: string) => setD({ ...d, areas: d.areas.includes(a) ? d.areas.filter((x) => x !== a) : [...d.areas, a] })
  return (
    <Tarjeta className="border-azul-200 p-4">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gris-600">Título (solo para ti, no sale en el PDF)
          <input autoFocus className={entradaClase + ' !py-2.5 text-sm font-normal'} maxLength={150} placeholder="Por ejemplo: Trabajos no incluidos" value={d.titulo} onChange={(e) => setD({ ...d, titulo: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gris-600">Texto de la nota (lo que verá el cliente)
          <textarea rows={4} className={entradaClase + ' !py-2.5 text-sm font-normal'} maxLength={2000} placeholder="Escribe la condición tal y como quieres que salga en el PDF." value={d.texto} onChange={(e) => setD({ ...d, texto: e.target.value })} />
        </label>
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold text-gris-600">¿Cómo se usa?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([['auto', 'Se añade sola', 'Entra en los presupuestos de los trabajos que marques abajo, al calcularlos.'], ['manual', 'La elijo yo', 'Aparece en la lista para añadirla con un clic cuando haga falta.']] as const).map(([k, t, x]) => (
              <button key={k} type="button" onClick={() => setD({ ...d, modo: k })} aria-pressed={d.modo === k}
                className={clsx('rounded-xl border px-3 py-2.5 text-left transition', d.modo === k ? 'border-azul-400 bg-azul-50 ring-2 ring-azul-100' : 'border-gris-200 bg-white hover:border-azul-400')}>
                <span className={clsx('block text-sm font-bold', d.modo === k && 'text-azul-700')}>{t}</span>
                <span className="block text-xs text-gris-500">{x}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold text-gris-600">¿Para qué trabajos? <span className="font-normal text-gris-500">· sin marcar ninguno = para todos</span></legend>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(LINEAS_SERVICIO).filter(([k]) => k !== 'GEN').map(([k, t]) => (
              <button key={k} type="button" onClick={() => alternar(k)} aria-pressed={d.areas.includes(k)}
                className={clsx('rounded-full border px-3 py-1 text-xs font-semibold transition', d.areas.includes(k) ? 'border-azul-400 bg-azul-50 text-azul-700' : 'border-gris-200 bg-white text-gris-600 hover:border-azul-400')}>{t}</button>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-[var(--color-azul-500)]" checked={d.activa} onChange={(e) => setD({ ...d, activa: e.target.checked })} />
          Activa <span className="font-normal text-gris-500">(desmárcala para dejar de usarla sin borrarla)</span>
        </label>
        <div className="flex gap-2">
          <Boton type="submit" cargando={guardar.isPending} icono={<Check className="size-4" />} className="!px-4 !py-2 text-sm">Guardar</Boton>
          <Boton type="button" variante="suave" className="!px-3 !py-2 text-sm" onClick={alCerrar} icono={<X className="size-4" />}>Cancelar</Boton>
        </div>
      </form>
    </Tarjeta>
  )
}


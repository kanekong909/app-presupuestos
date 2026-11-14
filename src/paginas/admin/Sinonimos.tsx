// SINÓNIMOS — cómo lo dicen los clientes → cómo se llama en el catálogo. La IA propone nuevos mirando lo que se corrige; tú apruebas o rechazas.
import { clsx } from 'clsx'
import { ArrowRight, Check, Pencil, Plus, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { BorrarConfirmando } from '../../componentes/Borrar'
import { api, ErrorApi, GRUPOS_SINONIMO, type SinonimoActivo, type SinonimoSugerido } from '../../lib/api'

const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')

export function Sinonimos() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['sinonimos'], queryFn: () => api<{ activos: SinonimoActivo[]; sugeridos: SinonimoSugerido[] }>('sinonimos') })
  const refrescar = () => qc.invalidateQueries({ queryKey: ['sinonimos'] })

  const sugerir = useMutation({
    mutationFn: () => api<{ nuevas: number }>('sinonimos/sugerir', { metodo: 'POST' }),
    onSuccess: (r) => { toast[r.nuevas ? 'success' : 'info'](r.nuevas ? `La IA propone ${r.nuevas} sinónimo${r.nuevas === 1 ? '' : 's'} nuevo${r.nuevas === 1 ? '' : 's'}` : 'La IA no ve sinónimos nuevos claros por ahora'); refrescar() },
    onError: (e) => toast.error(mensaje(e)),
  })

  return (
    <div className="grid min-w-0 gap-6">
      <Tarjeta className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="max-w-xl">
          <h2 className="font-display text-lg font-bold">Cómo aprende el vocabulario</h2>
          <p className="mt-1 text-sm text-gris-500">Mirando lo que se corrige a mano en los presupuestos, la IA propone sinónimos. <strong>Nunca se activan solos</strong>: tú los apruebas (puedes corregir el texto antes) o los rechazas.</p>
        </div>
        <Boton icono={<Sparkles className="size-4" />} cargando={sugerir.isPending} onClick={() => sugerir.mutate()} className="max-sm:w-full">Pedir sugerencias a la IA</Boton>
      </Tarjeta>

      {(q.data?.sugeridos.length ?? 0) > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold text-amarillo-600">Pendientes de aprobar ({q.data?.sugeridos.length})</h3>
          <Tarjeta className="divide-y divide-gris-100 border-amarillo-300">
            {q.data?.sugeridos.map((s) => <FilaSugerido key={s.id} s={s} alCambiar={refrescar} />)}
          </Tarjeta>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gris-600">Activos {q.data ? `(${q.data.activos.length})` : ''}</h3>
        </div>
        <FormNuevo alCrear={refrescar} />
        <Tarjeta className="mt-3 overflow-hidden">
          {q.isLoading && <Cargando />}
          {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
          <ul className="divide-y divide-gris-100">
            {q.data?.activos.map((s) => <FilaActivo key={s.id} s={s} alCambiar={refrescar} />)}
          </ul>
        </Tarjeta>
      </div>
    </div>
  )
}

function FormNuevo({ alCrear }: { alCrear: () => void }) {
  const [t, setT] = useState('')
  const [c, setC] = useState('')
  const [g, setG] = useState('General')
  const crear = useMutation({
    mutationFn: () => api('sinonimos', { metodo: 'POST', cuerpo: { termino: t, concepto_canonico: c, grupo: g } }),
    onSuccess: () => { toast.success('Sinónimo añadido'); setT(''); setC(''); alCrear() },
    onError: (e) => toast.error(mensaje(e)),
  })
  return (
    <form className="grid gap-2 rounded-2xl border border-gris-200 bg-white p-3 sm:grid-cols-[1fr_auto_1fr_auto_auto] sm:items-center" onSubmit={(e) => { e.preventDefault(); crear.mutate() }}>
      <input className={entradaClase + ' !py-2'} value={t} onChange={(e) => setT(e.target.value)} placeholder="Cómo lo dicen: paneles solares" aria-label="Cómo lo dicen" required />
      <ArrowRight className="hidden size-4 text-gris-400 sm:block" />
      <input className={entradaClase + ' !py-2'} value={c} onChange={(e) => setC(e.target.value)} placeholder="Cómo se llama en el catálogo: módulo fotovoltaico" aria-label="Cómo se llama en el catálogo" required />
      <select className="rounded-xl border border-gris-200 bg-white px-3 py-2 text-sm" value={g} onChange={(e) => setG(e.target.value)} aria-label="Grupo">{GRUPOS_SINONIMO.map((x) => <option key={x}>{x}</option>)}</select>
      <Boton type="submit" icono={<Plus className="size-4" />} cargando={crear.isPending} className="!px-4 !py-2 text-sm">Añadir</Boton>
    </form>
  )
}

function FilaActivo({ s, alCambiar }: { s: SinonimoActivo; alCambiar: () => void }) {
  const [editando, setEditando] = useState(false)
  const [t, setT] = useState(s.termino)
  const [c, setC] = useState(s.concepto_canonico)
  const cambiar = useMutation({
    mutationFn: (cuerpo: Record<string, unknown>) => api('sinonimos/' + s.id, { metodo: 'PATCH', cuerpo }),
    onSuccess: () => { setEditando(false); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const borrar = useMutation({ mutationFn: () => api('sinonimos/' + s.id, { metodo: 'DELETE' }), onSuccess: () => { toast.success('Sinónimo eliminado'); alCambiar() }, onError: (e) => toast.error(mensaje(e)) })

  if (editando) {
    return (
      <li className="grid gap-2 px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:py-2.5">
        <input className={entradaClase + ' min-w-0 !py-1.5 sm:!w-auto sm:min-w-40 sm:flex-1'} value={t} onChange={(e) => setT(e.target.value)} aria-label="Cómo lo dicen" />
        <ArrowRight className="size-4 rotate-90 justify-self-center text-gris-400 sm:rotate-0" />
        <input className={entradaClase + ' min-w-0 !py-1.5 sm:!w-auto sm:min-w-40 sm:flex-1'} value={c} onChange={(e) => setC(e.target.value)} aria-label="Cómo se llama en el catálogo" />
        <div className="flex gap-2">
          <Boton className="!px-3 !py-1.5 text-sm" icono={<Check className="size-4" />} cargando={cambiar.isPending} onClick={() => cambiar.mutate({ termino: t, concepto_canonico: c })}>Guardar</Boton>
          <Boton variante="suave" className="!px-2.5 !py-1.5" onClick={() => setEditando(false)} aria-label="Cancelar"><X className="size-4" /></Boton>
        </div>
      </li>
    )
  }
  return (
    <li className={clsx('px-4 py-3 text-sm sm:flex sm:items-center sm:gap-3 sm:py-2.5', !s.activo && 'opacity-50')}>
      <div className="min-w-0 sm:flex-1 [overflow-wrap:anywhere]">
        <span className="font-semibold">{s.termino}</span> <ArrowRight className="mx-1 inline size-3.5 text-gris-400" /> <span>{s.concepto_canonico}</span>
        {s.grupo && <span className="ml-2 inline-block rounded-full bg-gris-100 px-2 py-0.5 text-[11px] font-semibold text-gris-500">{s.grupo}</span>}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 sm:mt-0 sm:justify-end">
        <label className="flex items-center gap-1.5 text-xs text-gris-500"><input type="checkbox" checked={s.activo} onChange={(e) => cambiar.mutate({ activo: e.target.checked })} /> Activo</label>
        <div className="flex items-center">
          <button type="button" onClick={() => setEditando(true)} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-azul-50 hover:text-azul-600" aria-label={'Editar ' + s.termino}><Pencil className="size-4" /></button>
          <BorrarConfirmando soloIcono titulo={'Eliminar ' + s.termino} cargando={borrar.isPending} alBorrar={() => borrar.mutate()} className="!size-8" />
        </div>
      </div>
    </li>
  )
}

function FilaSugerido({ s, alCambiar }: { s: SinonimoSugerido; alCambiar: () => void }) {
  const [t, setT] = useState(s.termino)
  const [c, setC] = useState(s.concepto_canonico)
  const aprobar = useMutation({
    mutationFn: () => api(`sinonimos/sugeridos/${s.id}/aprobar`, { metodo: 'POST', cuerpo: { termino: t, concepto_canonico: c, grupo: s.grupo } }),
    onSuccess: () => { toast.success('Sinónimo activado'); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const rechazar = useMutation({ mutationFn: () => api(`sinonimos/sugeridos/${s.id}/rechazar`, { metodo: 'POST' }), onSuccess: alCambiar, onError: (e) => toast.error(mensaje(e)) })
  return (
    <div className="px-4 py-3">
      <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <input className={entradaClase + ' min-w-0 !py-1.5 sm:!w-auto sm:min-w-40 sm:flex-1'} value={t} onChange={(e) => setT(e.target.value)} aria-label="Cómo lo dicen" />
        <ArrowRight className="size-4 rotate-90 justify-self-center text-gris-400 sm:rotate-0" />
        <input className={entradaClase + ' min-w-0 !py-1.5 sm:!w-auto sm:min-w-40 sm:flex-1'} value={c} onChange={(e) => setC(e.target.value)} aria-label="Cómo se llama en el catálogo" />
        <div className="flex gap-2">
          <Boton className="!px-3 !py-1.5 text-sm max-sm:flex-1" icono={<Check className="size-4" />} cargando={aprobar.isPending} onClick={() => aprobar.mutate()}>Aprobar</Boton>
          <Boton variante="suave" className="!px-3 !py-1.5 text-sm hover:!text-rojo max-sm:flex-1" icono={<X className="size-4" />} cargando={rechazar.isPending} onClick={() => rechazar.mutate()}>Rechazar</Boton>
        </div>
      </div>
      {s.motivo && <p className="mt-1.5 text-xs text-gris-500">{s.grupo ? s.grupo + ' · ' : ''}{s.motivo}</p>}
    </div>
  )
}

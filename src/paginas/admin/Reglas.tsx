// REGLAS — instrucciones de la empresa en lenguaje normal que se le dan a la IA, y los productos/servicios «fijados» (siempre se usa este para tal concepto).
import { clsx } from 'clsx'
import { AlertTriangle, ArrowRight, Check, Pencil, Pin, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Tarjeta, entradaClase } from '../../componentes/ui'
import { BorrarConfirmando } from '../../componentes/Borrar'
import { api, ErrorApi, type ConflictoRegla, type Fijado, type Regla } from '../../lib/api'
import { fecha } from '../../lib/formato'

const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')

/** Pregunta a la IA si la regla choca con otras. Devuelve los conflictos (vacío si no hay o si no se pudo revisar). */
async function revisar(cuerpo: { nombre: string; condicion: string; accion: string }, excluirId?: number): Promise<ConflictoRegla[]> {
  const r = await api<{ conflictos: ConflictoRegla[] }>('reglas/revisar', { metodo: 'POST', cuerpo: { ...cuerpo, excluir_id: excluirId } })
  return r.conflictos
}

/** El aviso con los choques encontrados; la persona decide si guarda igualmente. */
function AvisoConflictos({ conflictos, alGuardar, alCancelar, guardando }: { conflictos: ConflictoRegla[]; alGuardar: () => void; alCancelar: () => void; guardando: boolean }) {
  return (
    <div className="rounded-2xl border border-amarillo-300 bg-amarillo-50 p-4 text-sm">
      <p className="flex items-center gap-2 font-bold text-amarillo-600"><AlertTriangle className="size-4" /> Esta regla puede chocar con {conflictos.length === 1 ? 'otra' : `otras ${conflictos.length}`}</p>
      <ul className="mt-2 grid gap-2">
        {conflictos.map((c) => (
          <li key={c.regla_id} className="rounded-xl bg-white p-3">
            <div className="font-semibold">{c.nombre} <span className="ml-1 rounded-full bg-gris-100 px-2 py-0.5 text-[11px] font-semibold text-gris-500">{c.tipo === 'duplicada' ? 'repetida' : 'contradicción'}</span></div>
            <div className="mt-0.5 text-gris-600"><span className="text-gris-400">Cuando</span> {c.condicion} <ArrowRight className="mx-1 inline size-3.5 text-gris-400" /> {c.accion}</div>
            <p className="mt-1 text-gris-500">{c.motivo}</p>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Boton variante="secundario" className="!px-3 !py-1.5 text-sm" cargando={guardando} onClick={alGuardar}>Guardar de todos modos</Boton>
        <Boton variante="suave" className="!px-3 !py-1.5 text-sm" onClick={alCancelar}>Corregirla</Boton>
      </div>
    </div>
  )
}

export function Reglas() {
  const qc = useQueryClient()
  const reglas = useQuery({ queryKey: ['reglas'], queryFn: () => api<{ reglas: Regla[] }>('reglas') })
  const fijados = useQuery({ queryKey: ['fijados'], queryFn: () => api<{ fijados: Fijado[] }>('fijados') })
  const refrescar = () => qc.invalidateQueries({ queryKey: ['reglas'] })
  const quitarFijado = useMutation({
    mutationFn: (id: number) => api('fijados/' + id, { metodo: 'DELETE' }),
    onSuccess: () => { toast.success('Fijado quitado'); qc.invalidateQueries({ queryKey: ['fijados'] }) },
    onError: (e) => toast.error(mensaje(e)),
  })

  return (
    <div className="grid min-w-0 gap-8">
      <div className="min-w-0">
        <Tarjeta className="p-5">
          <h2 className="font-display text-lg font-bold">Reglas para la IA</h2>
          <p className="mt-1 max-w-2xl text-sm text-gris-500">Escríbelas como se lo dirías a un técnico nuevo. Se le pasan a la IA en cada presupuesto nuevo, y mandan sobre sus preferencias. Ejemplo: <em>cuando</em> «piden cable para un cargador monofásico» <em>→</em> «usar manguera RZ1-K 3G6, en metros».</p>
        </Tarjeta>
        <div className="mt-3"><FormRegla alGuardar={refrescar} /></div>
        <Tarjeta className="mt-3 overflow-hidden">
          {reglas.isLoading && <Cargando />}
          {reglas.error && <div className="p-4"><Aviso>{mensaje(reglas.error)}</Aviso></div>}
          <ul className="divide-y divide-gris-100">
            {reglas.data?.reglas.map((r) => <FilaRegla key={r.id} r={r} alCambiar={refrescar} />)}
          </ul>
        </Tarjeta>
      </div>

      <div>
        <h3 className="mb-1 flex items-center gap-2 text-sm font-bold text-gris-600"><Pin className="size-4" /> Fijados {fijados.data ? `(${fijados.data.fijados.length})` : ''}</h3>
        <p className="mb-2 text-sm text-gris-500">Para estos conceptos se usa siempre el producto o servicio indicado, sin preguntar a la IA. Se crean desde una línea de presupuesto con «Usar siempre este».</p>
        <Tarjeta className="overflow-hidden">
          {fijados.data?.fijados.length === 0 && <p className="p-4 text-sm text-gris-500">Todavía no hay ninguno.</p>}
          <ul className="divide-y divide-gris-100">
            {fijados.data?.fijados.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{f.concepto}</span> <ArrowRight className="mx-1 inline size-3.5 text-gris-400" /> <span>{f.nombre}</span>
                  <div className="text-xs text-gris-400">{f.tipo === 'producto' ? 'Material' : 'Servicio'}{f.creado_por ? ' · ' + f.creado_por : ''} · {fecha(f.created_at)}</div>
                </div>
                <BorrarConfirmando soloIcono titulo={'Quitar fijado de ' + f.concepto} cargando={quitarFijado.isPending} alBorrar={() => quitarFijado.mutate(f.id)} className="!size-8" />
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
    </div>
  )
}

function FormRegla({ alGuardar }: { alGuardar: () => void }) {
  const [nombre, setNombre] = useState('')
  const [cond, setCond] = useState('')
  const [acc, setAcc] = useState('')
  const [conflictos, setConflictos] = useState<ConflictoRegla[] | null>(null)
  const crear = useMutation({
    mutationFn: () => api('reglas', { metodo: 'POST', cuerpo: { nombre, condicion: cond, accion: acc } }),
    onSuccess: () => { toast.success('Regla añadida'); setNombre(''); setCond(''); setAcc(''); setConflictos(null); alGuardar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  const comprobar = useMutation({
    mutationFn: () => revisar({ nombre, condicion: cond, accion: acc }),
    onSuccess: (c) => { if (c.length) setConflictos(c); else crear.mutate() },
    onError: () => crear.mutate(),   // si no se puede revisar, no se bloquea
  })
  return (
    <div className="grid gap-3">
    <form className="grid gap-2 rounded-2xl border border-gris-200 bg-white p-3 sm:grid-cols-[10rem_1fr_1fr_auto] sm:items-center" onSubmit={(e) => { e.preventDefault(); setConflictos(null); comprobar.mutate() }}>
      <input className={entradaClase + ' !py-2'} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre corto" aria-label="Nombre" required />
      <input className={entradaClase + ' !py-2'} value={cond} onChange={(e) => setCond(e.target.value)} placeholder="Cuando…: piden cable para cargador monofásico" aria-label="Cuando" required />
      <input className={entradaClase + ' !py-2'} value={acc} onChange={(e) => setAcc(e.target.value)} placeholder="Hacer…: usar manguera RZ1-K 3G6, en metros" aria-label="Hacer" required />
      <Boton type="submit" icono={<Plus className="size-4" />} cargando={crear.isPending || comprobar.isPending} className="!px-4 !py-2 text-sm">Añadir</Boton>
    </form>
    {conflictos && <AvisoConflictos conflictos={conflictos} guardando={crear.isPending} alGuardar={() => crear.mutate()} alCancelar={() => setConflictos(null)} />}
    </div>
  )
}

function FilaRegla({ r, alCambiar }: { r: Regla; alCambiar: () => void }) {
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState(r.nombre)
  const [cond, setCond] = useState(r.condicion)
  const [acc, setAcc] = useState(r.accion)
  const [conflictos, setConflictos] = useState<{ conflictos: ConflictoRegla[]; cuerpo: Record<string, unknown> } | null>(null)
  const cambiar = useMutation({
    mutationFn: (cuerpo: Record<string, unknown>) => api('reglas/' + r.id, { metodo: 'PATCH', cuerpo }),
    onSuccess: () => { setEditando(false); setConflictos(null); alCambiar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  // Al editar el texto o al reactivarla se vuelve a comprobar que no choque con las demás
  const comprobar = useMutation({
    mutationFn: async (cuerpo: Record<string, unknown>) => ({ cuerpo, conflictos: await revisar({ nombre: String(cuerpo.nombre ?? r.nombre), condicion: String(cuerpo.condicion ?? r.condicion), accion: String(cuerpo.accion ?? r.accion) }, r.id) }),
    onSuccess: (x) => { if (x.conflictos.length) setConflictos(x); else cambiar.mutate(x.cuerpo) },
    onError: (_e, cuerpo) => cambiar.mutate(cuerpo),
  })
  const borrar = useMutation({ mutationFn: () => api('reglas/' + r.id, { metodo: 'DELETE' }), onSuccess: () => { toast.success('Regla eliminada'); alCambiar() }, onError: (e) => toast.error(mensaje(e)) })

  const aviso = conflictos && <AvisoConflictos conflictos={conflictos.conflictos} guardando={cambiar.isPending} alGuardar={() => cambiar.mutate(conflictos.cuerpo)} alCancelar={() => setConflictos(null)} />
  if (editando) {
    return (
      <li className="grid gap-2 px-4 py-3 sm:grid-cols-[10rem_1fr_1fr_auto] sm:items-center">
        <input className={entradaClase + ' !py-1.5'} value={nombre} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre" />
        <input className={entradaClase + ' !py-1.5'} value={cond} onChange={(e) => setCond(e.target.value)} aria-label="Cuando" />
        <input className={entradaClase + ' !py-1.5'} value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="Hacer" />
        <div className="flex gap-2">
          <Boton className="!px-3 !py-1.5 text-sm" icono={<Check className="size-4" />} cargando={cambiar.isPending || comprobar.isPending} onClick={() => comprobar.mutate({ nombre, condicion: cond, accion: acc })}>Guardar</Boton>
          <Boton variante="suave" className="!px-2.5 !py-1.5" onClick={() => { setEditando(false); setConflictos(null) }} aria-label="Cancelar"><X className="size-4" /></Boton>
        </div>
        {aviso && <div className="sm:col-span-4">{aviso}</div>}
      </li>
    )
  }
  return (
    <li className={clsx('px-4 py-3.5 text-sm', !r.activo && 'opacity-50')}>
      <div className="sm:flex sm:items-start sm:gap-3">
        <div className="min-w-0 sm:flex-1 [overflow-wrap:anywhere]">
          <div className="font-semibold">{r.nombre}</div>
          {/* «Cuando» y «Hacer» en líneas separadas con su etiqueta: se leen de un vistazo, también en el móvil */}
          <dl className="mt-1.5 grid gap-1.5 text-gris-700">
            <div className="grid grid-cols-[3.75rem_1fr] items-baseline gap-2"><dt className="rounded-md bg-gris-100 px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-gris-500">Cuando</dt><dd>{r.condicion}</dd></div>
            <div className="grid grid-cols-[3.75rem_1fr] items-baseline gap-2"><dt className="rounded-md bg-azul-50 px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-azul-600">Hacer</dt><dd>{r.accion}</dd></div>
          </dl>
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-gris-100 pt-2 sm:mt-0 sm:justify-end sm:border-0 sm:pt-0">
          <label className="flex items-center gap-1.5 text-xs text-gris-500"><input type="checkbox" checked={r.activo} onChange={(e) => (e.target.checked ? comprobar.mutate({ activo: true }) : cambiar.mutate({ activo: false }))} /> Activa</label>
          <div className="flex items-center">
            <button type="button" onClick={() => setEditando(true)} className="grid size-8 place-items-center rounded-lg text-gris-400 hover:bg-azul-50 hover:text-azul-600" aria-label={'Editar ' + r.nombre}><Pencil className="size-4" /></button>
            <BorrarConfirmando soloIcono titulo={'Eliminar ' + r.nombre} cargando={borrar.isPending} alBorrar={() => borrar.mutate()} className="!size-8" />
          </div>
        </div>
      </div>
      {aviso && <div className="mt-2">{aviso}</div>}
    </li>
  )
}

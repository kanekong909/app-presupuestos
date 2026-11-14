// Elegir los proveedores de material preferidos, en orden: los que están arriba se prefieren a los de abajo.
import { clsx } from 'clsx'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Boton } from '../../componentes/ui'
import { api, ErrorApi, type Proveedor } from '../../lib/api'

const lista = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean)

export function FilaProveedores({ clave, titulo, ayuda, valor, alGuardar }: { clave: string; titulo: string; ayuda: string; valor: string; alGuardar: () => void }) {
  const [elegidos, setElegidos] = useState<string[]>(lista(valor))
  const q = useQuery({ queryKey: ['proveedores'], queryFn: () => api<{ proveedores: Proveedor[] }>('proveedores'), staleTime: 5 * 60_000 })
  const guardar = useMutation({
    mutationFn: () => api('configuracion/' + clave, { metodo: 'PUT', cuerpo: { valor: elegidos.join(',') } }),
    onSuccess: () => { toast.success('Proveedores guardados'); alGuardar() },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido guardar.'),
  })
  const disponibles = (q.data?.proveedores ?? []).filter((p) => !elegidos.some((e) => e.toLowerCase() === p.proveedor.toLowerCase()))
  const cantidad = (nombre: string) => q.data?.proveedores.find((p) => p.proveedor.toLowerCase() === nombre.toLowerCase())?.productos
  const mover = (i: number, d: -1 | 1) => { const n = [...elegidos]; [n[i], n[i + d]] = [n[i + d], n[i]]; setElegidos(n) }
  const cambiado = elegidos.join(',') !== lista(valor).join(',')

  return (
    <div className="px-5 py-4">
      <div className="font-semibold">{titulo}</div>
      <div className="text-xs text-gris-500">{ayuda}</div>

      <ol className="mt-3 flex flex-col gap-1.5">
        {elegidos.length === 0 && <li className="text-sm italic text-gris-400">Ninguno: la IA elige entre todos por igual.</li>}
        {elegidos.map((p, i) => (
          <li key={p} className="flex items-center gap-2 rounded-lg border border-gris-200 bg-white px-3 py-2 text-sm">
            <span className="grid size-5 place-items-center rounded-full bg-azul-50 text-[11px] font-bold text-azul-600">{i + 1}</span>
            <span className="flex-1 font-semibold">{p}</span>
            {cantidad(p) !== undefined && <span className="cifras text-xs text-gris-400">{cantidad(p)?.toLocaleString('es-ES')} productos</span>}
            <button type="button" disabled={i === 0} onClick={() => mover(i, -1)} className="rounded p-1 text-gris-400 hover:bg-gris-100 disabled:opacity-30" aria-label="Subir"><ArrowUp className="size-4" /></button>
            <button type="button" disabled={i === elegidos.length - 1} onClick={() => mover(i, 1)} className="rounded p-1 text-gris-400 hover:bg-gris-100 disabled:opacity-30" aria-label="Bajar"><ArrowDown className="size-4" /></button>
            <button type="button" onClick={() => setElegidos(elegidos.filter((x) => x !== p))} className="rounded p-1 text-gris-400 hover:bg-rojo-50 hover:text-rojo" aria-label={'Quitar ' + p}><X className="size-4" /></button>
          </li>
        ))}
      </ol>

      {disponibles.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-gris-400">Añadir:</span>
          {disponibles.map((p) => (
            <button key={p.proveedor} type="button" onClick={() => setElegidos([...elegidos, p.proveedor])}
              className={clsx('inline-flex items-center gap-1 rounded-full border border-dashed border-gris-300 px-3 py-1 text-xs font-semibold text-gris-600 transition hover:border-azul-400 hover:bg-azul-50 hover:text-azul-700')}>
              <Plus className="size-3" /> {p.proveedor} <span className="cifras font-normal text-gris-400">({p.productos.toLocaleString('es-ES')})</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-3"><Boton variante="secundario" className="!px-4 !py-2 text-sm" disabled={!cambiado} cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Boton></div>
    </div>
  )
}

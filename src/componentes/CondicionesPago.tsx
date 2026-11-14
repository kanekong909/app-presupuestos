// CONDICIONES DE PAGO — elegir cómo paga el cliente (contado, dos o tres plazos, o a medida), con porcentajes editables,
// el importe en euros de cada pago y el aviso de que la suma tiene que ser 100 %.
import { clsx } from 'clsx'
import { Plus, X } from 'lucide-react'
import { eur } from '../lib/formato'
import { entradaClase } from './ui'

export type Cuando = 'aceptacion' | 'inicio' | 'avance' | 'fin'
export interface Plazo { porcentaje: number | string; cuando: Cuando; importe?: number; texto?: string }
export type Modalidad = 'contado' | 'dos_60_40' | 'dos_50_50' | 'tres' | 'personalizado'
export interface CondicionesPagoDatos { modalidad: Modalidad; plazos: Plazo[]; nota?: string | null }

export const CUANDO: Record<Cuando, string> = {
  aceptacion: 'Al aceptar el presupuesto', inicio: 'Al iniciar los trabajos', avance: 'Durante la obra (según avance)', fin: 'Al finalizar los trabajos',
}

const MODELOS: { id: Modalidad; titulo: string; detalle: string; plazos: Plazo[] }[] = [
  { id: 'contado', titulo: 'Al contado', detalle: '100 %', plazos: [{ porcentaje: 100, cuando: 'aceptacion' }] },
  { id: 'dos_60_40', titulo: '2 pagos', detalle: '60 % + 40 %', plazos: [{ porcentaje: 60, cuando: 'aceptacion' }, { porcentaje: 40, cuando: 'fin' }] },
  { id: 'dos_50_50', titulo: '2 pagos', detalle: '50 % + 50 %', plazos: [{ porcentaje: 50, cuando: 'inicio' }, { porcentaje: 50, cuando: 'fin' }] },
  { id: 'tres', titulo: '3 pagos', detalle: '40 + 30 + 30 %', plazos: [{ porcentaje: 40, cuando: 'aceptacion' }, { porcentaje: 30, cuando: 'avance' }, { porcentaje: 30, cuando: 'fin' }] },
  { id: 'personalizado', titulo: 'A medida', detalle: 'tú decides', plazos: [{ porcentaje: 50, cuando: 'inicio' }, { porcentaje: 50, cuando: 'fin' }] },
]

const num = (v: number | string) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0 }
export const sumaPorcentajes = (plazos: Plazo[]) => Math.round(plazos.reduce((a, p) => a + num(p.porcentaje), 0) * 100) / 100
export const pctTexto = (n: number | string) => String(Math.round(num(n) * 100) / 100).replace('.', ',')

/** ¿Están bien? (entre 1 y 6 pagos, cada uno de más de 0 % y la suma exacta de 100 %). Devuelve el aviso o null. */
export function problemaPago(c: CondicionesPagoDatos | null): string | null {
  if (!c) return null
  if (c.plazos.some((p) => num(p.porcentaje) <= 0)) return 'Cada pago tiene que ser de más de 0 %.'
  const s = sumaPorcentajes(c.plazos)
  if (Math.abs(s - 100) > 0.005) return `Los porcentajes suman ${pctTexto(s)} %: tienen que sumar 100 %.`
  return null
}

/** Los importes de cada pago; el último se lleva el redondeo para que la suma sea exacta (igual que en la API). */
export function importesDe(plazos: Plazo[], total: number): number[] {
  let resto = Math.round(total * 100) / 100
  return plazos.map((p, i) => {
    const imp = i === plazos.length - 1 ? resto : Math.round(total * num(p.porcentaje)) / 100
    resto = Math.round((resto - imp) * 100) / 100
    return imp
  })
}

export function CondicionesPago({ valor, onChange, total, prefijo = 'pago' }: { valor: CondicionesPagoDatos | null; onChange: (c: CondicionesPagoDatos | null) => void; total?: number; prefijo?: string }) {
  const elegir = (id: Modalidad) => {
    if (valor?.modalidad === id && id !== 'personalizado') return onChange(null)   // pulsar otra vez la elegida la quita
    const m = MODELOS.find((x) => x.id === id)!
    onChange({ modalidad: id, plazos: m.plazos.map((p) => ({ ...p })), nota: valor?.nota ?? null })
  }
  const cambiar = (plazos: Plazo[]) => {
    if (!valor) return
    // Si lo que se ha escrito ya es una de las modalidades de siempre, se queda con su nombre; si no, es «a medida»
    const igual = MODELOS.find((m) => m.id !== 'personalizado' && m.plazos.length === plazos.length && m.plazos.every((p, i) => num(p.porcentaje) === num(plazos[i].porcentaje)))
    onChange({ ...valor, modalidad: igual?.id ?? 'personalizado', plazos })
  }
  const poner = (i: number, parte: Partial<Plazo>) => cambiar(valor!.plazos.map((p, k) => (k === i ? { ...p, ...parte } : p)))
  const problema = problemaPago(valor)
  const importes = valor && total !== undefined && total > 0 ? importesDe(valor.plazos, total) : null
  const suma = valor ? sumaPorcentajes(valor.plazos) : 0

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Forma de pago" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {MODELOS.map((m) => {
          const activa = valor?.modalidad === m.id
          return (
            <button key={m.id} type="button" onClick={() => elegir(m.id)} aria-pressed={activa}
              className={clsx('rounded-xl border px-3 py-2.5 text-left transition', activa ? 'border-azul-400 bg-azul-50 ring-2 ring-azul-100' : 'border-gris-200 bg-white hover:border-azul-400')}>
              <span className={clsx('block text-sm font-bold', activa ? 'text-azul-700' : 'text-tinta')}>{m.titulo}</span>
              <span className="block whitespace-nowrap text-xs text-gris-500">{m.detalle}</span>
            </button>
          )
        })}
      </div>

      {valor && (
        <div className="flex flex-col gap-2 rounded-xl bg-gris-50 p-3">
          {valor.plazos.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-2 sm:bg-transparent sm:p-0">
              <span className="w-6 text-sm font-bold text-gris-500">{i + 1}º</span>
              <span className="relative w-24 shrink-0">
                <input id={`${prefijo}-pct-${i}`} inputMode="decimal" className={entradaClase + ' !py-2 pr-7 text-sm'} value={String(p.porcentaje)} onChange={(e) => poner(i, { porcentaje: e.target.value })} aria-label={`Porcentaje del pago ${i + 1}`} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gris-400">%</span>
              </span>
              {importes && <span className="cifras ml-auto text-right text-sm font-bold sm:order-last sm:ml-0 sm:w-28">{eur(importes[i])}</span>}
              {valor.plazos.length > 1 && (
                <button type="button" onClick={() => cambiar(valor.plazos.filter((_, k) => k !== i))} className="grid size-8 place-items-center rounded-lg text-gris-400 transition hover:bg-rojo-50 hover:text-rojo sm:order-last" aria-label={`Quitar el pago ${i + 1}`}><X className="size-4" /></button>
              )}
              <select className={entradaClase + ' !py-2 text-sm sm:min-w-0 sm:flex-1 max-sm:w-full'} value={p.cuando} onChange={(e) => poner(i, { cuando: e.target.value as Cuando })} aria-label={`Cuándo se paga el pago ${i + 1}`}>
                {(Object.entries(CUANDO) as [Cuando, string][]).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
              </select>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {valor.plazos.length < 6
              ? <button type="button" onClick={() => cambiar([...valor.plazos, { porcentaje: Math.max(0, Math.round((100 - suma) * 100) / 100) || 10, cuando: 'fin' }])} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-azul-600 transition hover:bg-azul-50"><Plus className="size-3.5" /> Añadir un pago</button>
              : <span />}
            <span className={clsx('text-xs font-bold', problema ? 'text-rojo' : 'text-verde')} role="status">
              {problema ? <>Suma {pctTexto(suma)} %{suma < 100 ? ` · faltan ${pctTexto(100 - suma)} %` : ` · sobran ${pctTexto(suma - 100)} %`}</> : 'Suma 100 % ✓'}
            </span>
          </div>
          <label className="flex flex-col gap-1 pt-1 text-xs font-semibold text-gris-600">Nota para el cliente (opcional)
            <input className={entradaClase + ' !py-2 text-sm font-normal'} maxLength={300} placeholder="Por ejemplo: pago por transferencia bancaria" value={valor.nota ?? ''} onChange={(e) => onChange({ ...valor, nota: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  )
}

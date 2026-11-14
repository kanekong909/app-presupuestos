// BUSCADOR DE CLIENTE — busca en la base de clientes de «Servicios Clim» (solo lectura) y devuelve su nombre, teléfono y email para rellenar el presupuesto.
// Si esa base no está configurada en la API, no se pinta nada.
import { clsx } from 'clsx'
import { Loader2, Search, UserRound } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { entradaClase } from './ui'

export interface ClienteBuscado { id: number; nombre: string; telefono: string; email: string; direccion: string; dni?: string; calle?: string; piso?: string; codigo_postal?: string; ciudad?: string; provincia?: string }

export function BuscadorCliente({ alElegir, className }: { alElegir: (c: ClienteBuscado) => void; className?: string }) {
  const [texto, setTexto] = useState('')
  const [buscado, setBuscado] = useState('')
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLDivElement>(null)
  const [hueco, setHueco] = useState<{ arriba: boolean; alto: number }>({ arriba: false, alto: 288 })

  const estado = useQuery({ queryKey: ['clientes', 'estado'], queryFn: () => api<{ disponible: boolean }>('clientes'), staleTime: 10 * 60_000 })
  useEffect(() => { const t = setTimeout(() => setBuscado(texto.trim()), 300); return () => clearTimeout(t) }, [texto])
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false) }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [])

  const q = useQuery({
    queryKey: ['clientes', 'buscar', buscado],
    enabled: !!estado.data?.disponible && buscado.length >= 2,
    queryFn: () => api<{ clientes: ClienteBuscado[] }>('clientes?q=' + encodeURIComponent(buscado)),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
  // Si debajo no cabe la lista y arriba hay más sitio, se abre hacia arriba (y se ajusta su alto al hueco que haya)
  useLayoutEffect(() => {
    if (!abierto) return
    const medir = () => {
      const r = campo.current?.getBoundingClientRect()
      if (!r) return
      const debajo = window.innerHeight - r.bottom - 16
      const encima = r.top - 16
      const arriba = debajo < 220 && encima > debajo
      setHueco({ arriba, alto: Math.max(140, Math.min(288, arriba ? encima : debajo)) })
    }
    medir()
    window.addEventListener('resize', medir)
    window.addEventListener('scroll', medir, true)
    return () => { window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true) }
  }, [abierto, buscado])
  if (!estado.data?.disponible) return null

  const elegir = (c: ClienteBuscado) => { alElegir(c); setTexto(''); setBuscado(''); setAbierto(false) }
  const lista = buscado.length >= 2 ? q.data?.clientes ?? [] : []

  return (
    <div ref={ref} className={clsx('relative', className)}>
      <label htmlFor="buscar-cliente" className="mb-1.5 block text-xs font-semibold text-gris-600">Buscar un cliente que ya tengas en Servicios Clim</label>
      <div ref={campo} className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
        <input id="buscar-cliente" type="search" autoComplete="off" className={entradaClase + ' !py-2.5 pl-10 pr-10 text-sm'} placeholder="Nombre, teléfono o email…" value={texto}
          onChange={(e) => { setTexto(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)} role="combobox" aria-expanded={abierto} aria-controls="lista-clientes" />
        {q.isFetching && <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-gris-400" />}
      </div>
      {abierto && buscado.length >= 2 && (
        <ul id="lista-clientes" role="listbox" style={{ maxHeight: hueco.alto }} className={clsx('absolute inset-x-0 z-30 overflow-y-auto rounded-xl border border-gris-200 bg-white py-1 shadow-flota', hueco.arriba ? 'bottom-full mb-1.5' : 'top-full mt-1.5')}>
          {q.error && <li className="px-4 py-3 text-sm text-rojo">{(q.error as Error).message}</li>}
          {!q.error && !q.isFetching && lista.length === 0 && <li className="px-4 py-3 text-sm text-gris-500">Ningún cliente encaja con «{buscado}».</li>}
          {lista.map((c) => (
            <li key={c.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => elegir(c)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-azul-50">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-azul-50 text-azul-600"><UserRound className="size-[18px]" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{c.nombre}</span>
                  <span className="block truncate text-xs text-gris-500">{[c.telefono, c.email, c.direccion].filter(Boolean).join(' · ') || 'Sin más datos'}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

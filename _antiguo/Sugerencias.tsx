// SUGERENCIAS — lo que el sistema ha aprendido de tus ediciones. Nada cambia solo: tú aceptas, descartas o marcas «fue puntual».
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { BrainCircuit, Check, ChevronDown, Download, ExternalLink, FlaskConical, RotateCcw, X, Zap } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, descargar, ErrorApi } from '../lib/api'
import { eur, haceCuanto } from '../lib/formato'

interface Sugerencia {
  patron: string; tipo: string; linea: string | null; formato: string | null; codigo: string | null; titulo: string; explicacion: string
  confianza: 'Alta' | 'Media' | 'Baja'; veces: number; de_veces: number; destino: string; estado: string
  fila_sheet: { pestana: string; accion: string; buscar: Record<string, unknown>; columna: string; valor_actual: unknown; valor_nuevo: unknown; notas: string } | null
  simulacion: { presupuestos: number; euros: number | null; texto: string } | null
  evidencia: { id: string; fecha: string; antes: unknown; despues: unknown; enlace: string | null }[]
  decidida_en: string | null
}
interface Datos {
  ultima_lectura: string | null
  ajustes: { min_veces: number; min_constancia: number; dias_lectura: number; dias_memoria: number }
  resumen: { presupuestos_semana: number; ediciones_semana: number; nuevas_semana: number; pendientes: number }
  propuestas: Sugerencia[]; aceptadas: Sugerencia[]; decididas: Sugerencia[]
  perfil: { lineas: { linea: string; presupuestos: number; editados: number }[]; cambios: { tipo: string; linea: string | null; codigo: string | null; descripcion: string | null; veces: number; valores: string | null }[] }
  presupuestos: { id: string; fecha: string | null; linea: string; formato: string | null; total: number | null; pedido: string; prueba: boolean; ediciones: number; enlace: string | null }[]
}

const TIPOS: Record<string, string> = {
  mo_precio: 'Precio de mano de obra', mo_cantidad: 'Cantidad de mano de obra', mo_quitar: 'Servicio que quitas', mo_anadir: 'Servicio que añades', mo_texto: 'Nombre de servicio',
  mat_precio: 'Precio de material', mat_cantidad: 'Cantidad de material', mat_quitar: 'Material que quitas', mat_anadir: 'Material que añades', mat_texto: 'Nombre de material',
  nota_quitar: 'Nota que quitas', nota_cambiar: 'Nota que reescribes', nota_nueva: 'Nota que añades', ni_quitar: '«No incluye» que quitas', ni_nuevo: '«No incluye» que añades',
  proveedor: 'Proveedor que eliges', nota_clim: 'Instrucción «nota clim»',
}
const CONFIANZA = { Alta: 'bg-verde-50 text-verde', Media: 'bg-amarillo-100 text-amarillo-600', Baja: 'bg-rojo-50 text-rojo' }
type Pestana = 'propuestas' | 'aceptadas' | 'perfil' | 'presupuestos' | 'ajustes'

export function Sugerencias() {
  const cliente = useQueryClient()
  const q = useQuery({ queryKey: ['sugerencias'], queryFn: () => api<Datos>('sugerencias') })
  const [pestana, setPestana] = useState<Pestana>('propuestas')
  const accion = useMutation({
    mutationFn: (cuerpo: Record<string, unknown>) => api<{ accion: string }>('sugerencias/acciones', { metodo: 'POST', cuerpo }),
    onSuccess: (r) => {
      const msg: Record<string, string> = { aceptar: 'Aceptada. Pásala al Sheet desde «Aceptadas».', descartar: 'Descartada: solo vuelve si lo repites 3 veces más.', puntual: 'Hecho: esos cambios ya no cuentan.',
        aplicada: 'Marcada como pasada al Sheet.', deshacer: 'Vuelve a estar pendiente.', olvidar: 'Olvidado.', prueba: 'Marcado como prueba.', no_prueba: 'Vuelve a contar.', ajustes: 'Ajustes guardados.',
        aprender: 'Aprendiendo… en un minuto aparecerá lo nuevo.' }
      toast.success(msg[r.accion] ?? 'Hecho')
      cliente.invalidateQueries({ queryKey: ['sugerencias'] })
      if (r.accion === 'aprender') setTimeout(() => cliente.invalidateQueries({ queryKey: ['sugerencias'] }), 60_000)
    },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido'),
  })
  const hacer = (cuerpo: Record<string, unknown>) => accion.mutate(cuerpo)

  if (q.isLoading) return <Cargando texto="Leyendo lo aprendido…" />
  if (q.error || !q.data) return <Aviso>{(q.error as Error)?.message ?? 'No se ha podido abrir.'}</Aviso>
  const d = q.data

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Etiqueta>Aprendizaje</Etiqueta>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Lo que ha aprendido de ti</h1>
          <p className="mt-2 max-w-xl text-gris-500">Compara lo que propone el sistema con lo que dejas tú al editar. Nada cambia solo: tú decides. Última lectura: {d.ultima_lectura ? haceCuanto(d.ultima_lectura) : 'nunca'}.</p>
        </div>
        <Aprender hacer={hacer} ocupado={accion.isPending} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([['Presupuestos esta semana', d.resumen.presupuestos_semana], ['Ediciones tuyas esta semana', d.resumen.ediciones_semana], ['Sugerencias nuevas', d.resumen.nuevas_semana], ['Pendientes de decidir', d.resumen.pendientes]] as const).map(([t, v], i) => (
          <Tarjeta key={t} className="p-4"><div className={clsx('cifras font-display text-3xl font-extrabold', i === 3 && v ? 'text-amarillo-600' : 'text-azul-600')}>{v}</div><div className="mt-1 text-[13px] text-gris-500">{t}</div></Tarjeta>
        ))}
      </div>

      <div className="mt-8 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gris-200">
        {([['propuestas', `Sugerencias (${d.propuestas.length})`], ['aceptadas', `Aceptadas (${d.aceptadas.length})`], ['perfil', 'Mi perfil'], ['presupuestos', 'Presupuestos'], ['ajustes', 'Ajustes']] as const).map(([k, t]) => (
          <button key={k} onClick={() => setPestana(k)} className={clsx('relative whitespace-nowrap px-4 py-3 text-sm font-semibold transition-colors', pestana === k ? 'text-azul-700' : 'text-gris-500 hover:text-tinta')}>
            {t}{pestana === k && <motion.span layoutId="pestana-sug" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-azul-500" />}
          </button>
        ))}
      </div>

      <motion.div key={pestana} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
        {pestana === 'propuestas' && (d.propuestas.length ? (
          <Lista>{d.propuestas.map((s) => <TarjetaSugerencia key={s.patron} s={s} hacer={hacer} />)}</Lista>
        ) : <Vacio titulo="Todavía no hay sugerencias" texto={`Salen cuando repites el mismo cambio al menos ${d.ajustes.min_veces} veces y en el ${d.ajustes.min_constancia} % de los presupuestos parecidos. Sigue editando presupuestos: el sistema aprende cada noche.`} />)}

        {pestana === 'aceptadas' && (
          <>
            {d.aceptadas.length > 0 && (
              <Tarjeta className="mb-4 flex flex-wrap items-center justify-between gap-3 p-5">
                <p className="text-sm text-gris-600">Descarga el CSV y pasa cada fila al Google Sheet (dice la pestaña, dónde y qué valor). Cuando estén, pulsa «Ya está en el Sheet».</p>
                <Boton icono={<Download className="size-4" />} onClick={() => descargar('sugerencias?formato=csv', 'sugerencias_aceptadas.csv').catch((e) => toast.error(e.message))}>CSV para el Sheet</Boton>
              </Tarjeta>
            )}
            {d.aceptadas.length ? <Lista>{d.aceptadas.map((s) => <TarjetaSugerencia key={s.patron} s={s} hacer={hacer} />)}</Lista> : <Vacio titulo="Nada aceptado pendiente" texto="Las que aceptes aparecerán aquí hasta que las pases al Sheet." />}
            {d.decididas.length > 0 && (
              <>
                <Etiqueta className="mb-3 mt-10 block">Ya decididas</Etiqueta>
                <Lista>{d.decididas.map((s) => <TarjetaSugerencia key={s.patron} s={s} hacer={hacer} />)}</Lista>
              </>
            )}
          </>
        )}

        {pestana === 'perfil' && <Perfil d={d} hacer={hacer} />}

        {pestana === 'presupuestos' && (
          <Tarjeta className="overflow-hidden">
            <div className="border-b border-gris-100 px-5 py-4 text-sm text-gris-500">Los últimos 30 que ha hecho el sistema. Marca los de prueba para que no cuenten.</div>
            {d.presupuestos.length ? (
              <ul className="divide-y divide-gris-100">
                {d.presupuestos.map((p) => (
                  <li key={p.id} className={clsx('flex items-center gap-4 px-5 py-3', p.prueba && 'opacity-50')}>
                    <div className="min-w-0 flex-1">
                      <div className={clsx('truncate text-sm font-semibold', p.prueba && 'line-through')}>{p.pedido || p.id}</div>
                      <div className="text-xs text-gris-500">{p.linea} · {haceCuanto(p.fecha)}{p.total !== null && ` · ${eur(p.total)}`}{p.ediciones ? ` · editado ${p.ediciones} ${p.ediciones === 1 ? 'vez' : 'veces'}` : ''}</div>
                    </div>
                    {p.enlace && <a href={p.enlace} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-gris-400 hover:bg-azul-50 hover:text-azul-600" title="Abrir"><ExternalLink className="size-4" /></a>}
                    <button onClick={() => hacer({ accion: p.prueba ? 'no_prueba' : 'prueba', raiz: p.id })}
                      className={clsx('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition', p.prueba ? 'bg-amarillo-100 text-amarillo-600' : 'text-gris-500 hover:bg-gris-100')}>
                      <FlaskConical className="size-3.5" /> {p.prueba ? 'Es prueba' : 'Marcar prueba'}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="p-5 text-sm text-gris-500">Todavía ninguno.</p>}
          </Tarjeta>
        )}

        {pestana === 'ajustes' && <Ajustes d={d} hacer={hacer} ocupado={accion.isPending} />}
      </motion.div>
    </div>
  )
}

function Lista({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4"><AnimatePresence initial={false}>{children}</AnimatePresence></div>
}

function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Tarjeta className="plano relative overflow-hidden p-10 text-center">
      <motion.div className="mx-auto grid size-16 place-items-center rounded-2xl bg-white text-azul-500 shadow-tarjeta" animate={{ y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
        <BrainCircuit className="size-8" />
      </motion.div>
      <h2 className="mt-5 font-display text-xl font-extrabold">{titulo}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gris-500">{texto}</p>
    </Tarjeta>
  )
}

function TarjetaSugerencia({ s, hacer }: { s: Sugerencia; hacer: (c: Record<string, unknown>) => void }) {
  const [abierto, setAbierto] = useState<string | null>(null)
  const pct = s.de_veces ? Math.round((s.veces / s.de_veces) * 100) : 0
  const f = s.fila_sheet
  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}>
      <Tarjeta className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className={clsx('rounded-full px-2.5 py-1 text-xs font-bold', CONFIANZA[s.confianza])}>Confianza {s.confianza.toLowerCase()}</span>
          <span className="rounded-full bg-gris-100 px-2.5 py-1 text-xs font-semibold text-gris-600">{TIPOS[s.tipo] ?? s.tipo}</span>
          {s.linea && <span className="rounded-full bg-gris-100 px-2.5 py-1 text-xs font-semibold text-gris-600">{s.linea}</span>}
          {s.formato && <span className="rounded-full bg-gris-100 px-2.5 py-1 text-xs font-semibold text-gris-600">{s.formato}</span>}
          {s.estado !== 'propuesta' && <span className="rounded-full bg-azul-50 px-2.5 py-1 text-xs font-semibold text-azul-600">{s.estado}</span>}
        </div>
        <h3 className="mt-3 font-display text-lg font-bold leading-snug">{s.titulo}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-gris-600">{s.explicacion}</p>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 max-w-xs flex-1 overflow-hidden rounded-full bg-gris-100">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-azul-500 to-celeste" initial={{ width: 0 }} animate={{ width: `${Math.min(100, pct)}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
          </div>
          <span className="cifras text-xs font-semibold text-gris-500">{s.veces} de {s.de_veces} ({pct} %)</span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {([['sim', 'Simular'], ['pruebas', `Pruebas (${s.evidencia.length})`], ['sheet', 'Fila para el Sheet']] as const).map(([k, t]) => (
            <button key={k} onClick={() => setAbierto(abierto === k ? null : k)} className={clsx('inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition', abierto === k ? 'bg-azul-50 text-azul-700' : 'text-gris-500 hover:bg-gris-100')}>
              {t}<ChevronDown className={clsx('size-3.5 transition', abierto === k && 'rotate-180')} />
            </button>
          ))}
        </div>
        <AnimatePresence initial={false}>
          {abierto && (
            <motion.div key={abierto} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 rounded-xl bg-gris-50 p-4 text-sm">
                {abierto === 'sim' && <p className="leading-relaxed">{s.simulacion?.texto ?? 'Sin datos para simular.'}</p>}
                {abierto === 'pruebas' && (
                  <ul className="flex flex-col gap-1.5">
                    {s.evidencia.map((e, i) => (
                      <li key={i} className="flex items-center gap-2">
                        {e.enlace ? <a href={e.enlace} target="_blank" rel="noreferrer" className="font-semibold text-azul-600 hover:underline">{e.fecha}</a> : <span className="font-semibold">{e.fecha}</span>}
                        {/_quitar$/.test(s.tipo) ? <span className="text-gris-500">· lo quitaste</span> : e.antes !== null && e.despues !== null && <span className="cifras text-gris-500">· {String(e.antes)} → {String(e.despues)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {abierto === 'sheet' && f && (
                  <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                    <dt className="text-gris-500">Pestaña</dt><dd className="font-semibold">{f.pestana}</dd>
                    <dt className="text-gris-500">Acción</dt><dd>{f.accion}</dd>
                    <dt className="text-gris-500">Dónde</dt><dd>{Object.entries(f.buscar ?? {}).map(([k, v]) => `${k} = ${v}`).join(', ')}</dd>
                    <dt className="text-gris-500">Columna</dt><dd>{f.columna}</dd>
                    <dt className="text-gris-500">Valor nuevo</dt><dd className="font-bold text-azul-700">{String(f.valor_nuevo ?? '')}{f.valor_actual !== '' && f.valor_actual !== null && <span className="ml-2 font-normal text-gris-500">(ahora: {String(f.valor_actual)})</span>}</dd>
                    {f.notas && <><dt className="text-gris-500">Ojo</dt><dd>{f.notas}</dd></>}
                  </dl>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-gris-100 pt-4">
          {s.estado === 'propuesta' && <>
            <Boton icono={<Check className="size-4" />} onClick={() => hacer({ accion: 'aceptar', patron: s.patron })}>Aceptar</Boton>
            <Boton variante="secundario" icono={<X className="size-4" />} onClick={() => hacer({ accion: 'descartar', patron: s.patron })}>Descartar</Boton>
            <Boton variante="suave" onClick={() => hacer({ accion: 'puntual', patron: s.patron })}>Fue puntual</Boton>
          </>}
          {s.estado === 'aceptada' && <>
            <Boton icono={<Check className="size-4" />} onClick={() => hacer({ accion: 'aplicada', patron: s.patron })}>Ya está en el Sheet</Boton>
            <Boton variante="suave" icono={<RotateCcw className="size-4" />} onClick={() => hacer({ accion: 'deshacer', patron: s.patron })}>Volver a pendientes</Boton>
          </>}
          {(s.estado === 'aplicada' || s.estado === 'descartada') && <Boton variante="suave" icono={<RotateCcw className="size-4" />} onClick={() => hacer({ accion: 'deshacer', patron: s.patron })}>Volver a pendientes</Boton>}
        </div>
      </Tarjeta>
    </motion.div>
  )
}

function Perfil({ d, hacer }: { d: Datos; hacer: (c: Record<string, unknown>) => void }) {
  const grupos: [string, string[]][] = [['Precios que más cambias', ['mo_precio', 'mat_precio']], ['Cantidades que más cambias', ['mo_cantidad', 'mat_cantidad']],
    ['Filas que más quitas o añades', ['mo_quitar', 'mat_quitar', 'mo_anadir', 'mat_anadir']], ['Notas que más tocas', ['nota_quitar', 'nota_cambiar', 'nota_nueva', 'ni_quitar', 'ni_nuevo']],
    ['Instrucciones y proveedores', ['nota_clim', 'proveedor']]]
  const max = Math.max(1, ...d.perfil.lineas.map((l) => l.presupuestos))
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <Tarjeta className="p-5 sm:p-6">
        <Etiqueta>Por línea</Etiqueta>
        {d.perfil.lineas.length ? (
          <ul className="mt-4 flex flex-col gap-3">
            {d.perfil.lineas.map((l, i) => (
              <li key={l.linea}>
                <div className="flex justify-between text-sm"><b>{l.linea}</b><span className="cifras text-gris-500">{l.presupuestos} · editas el {l.presupuestos ? Math.round((l.editados / l.presupuestos) * 100) : 0} %</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gris-100">
                  <motion.div className="h-full rounded-full bg-azul-500" initial={{ width: 0 }} animate={{ width: `${(l.presupuestos / max) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.6 }} />
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-gris-500">Todavía no hay datos.</p>}
      </Tarjeta>
      <Tarjeta className="p-5 sm:p-6">
        <Etiqueta>Lo que más haces al editar</Etiqueta>
        <p className="mt-1 text-xs text-gris-500">Si algo no es así, pulsa «Olvidar» y deja de contar.</p>
        {grupos.map(([titulo, tipos]) => {
          const filas = d.perfil.cambios.filter((c) => tipos.includes(c.tipo)).slice(0, 8)
          if (!filas.length) return null
          return (
            <div key={titulo} className="mt-5">
              <div className="text-sm font-bold">{titulo}</div>
              <ul className="mt-2 divide-y divide-gris-100">
                {filas.map((c, i) => (
                  <li key={i} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">{c.descripcion || c.codigo}</div>
                      <div className="truncate text-xs text-gris-500">{TIPOS[c.tipo] ?? c.tipo}{c.linea ? ` · ${c.linea}` : ''}{c.valores && /_precio$|_cantidad$/.test(c.tipo) ? ` · pusiste ${c.valores}` : ''}</div>
                    </div>
                    <span className="cifras text-xs font-semibold text-gris-500">{c.veces}×</span>
                    <button onClick={() => hacer({ accion: 'olvidar', tipo: c.tipo, codigo: c.codigo ?? '', linea: c.linea ?? '' })} className="rounded-lg px-2 py-1 text-xs font-semibold text-gris-400 hover:bg-gris-100 hover:text-rojo">Olvidar</button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
        {!d.perfil.cambios.length && <p className="mt-3 text-sm text-gris-500">Todavía no hay cambios tuyos.</p>}
      </Tarjeta>
    </div>
  )
}

function Ajustes({ d, hacer, ocupado }: { d: Datos; hacer: (c: Record<string, unknown>) => void; ocupado: boolean }) {
  const [v, setV] = useState({ ...d.ajustes })
  const campo = (k: keyof typeof v, t: string, ayuda: string, min: number, max: number) => (
    <label className="block">
      <span className="text-sm font-semibold">{t}</span>
      <input type="number" min={min} max={max} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className={entradaClase + ' cifras mt-1.5'} />
      <span className="mt-1 block text-xs text-gris-500">{ayuda}</span>
    </label>
  )
  return (
    <Tarjeta className="max-w-2xl p-5 sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        {campo('min_veces', 'Veces mínimas para sugerir', 'Cuántas veces tienes que repetir un cambio.', 2, 50)}
        {campo('min_constancia', 'En qué parte de los parecidos (%)', 'Por ejemplo, 70 = en 7 de cada 10.', 30, 100)}
        {campo('dias_lectura', 'Cada noche lee los últimos (días)', 'Los presupuestos guardados de esos días.', 1, 30)}
        {campo('dias_memoria', 'Solo cuenta lo de los últimos (días)', 'Lo más viejo deja de contar.', 30, 1500)}
      </div>
      <Boton className="mt-6" cargando={ocupado} onClick={() => hacer({ accion: 'ajustes', ...v })}>Guardar ajustes</Boton>
    </Tarjeta>
  )
}

function Aprender({ hacer, ocupado }: { hacer: (c: Record<string, unknown>) => void; ocupado: boolean }) {
  const [dias, setDias] = useState(2)
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-gris-200 bg-white p-1.5 shadow-tarjeta">
      <select value={dias} onChange={(e) => setDias(Number(e.target.value))} className="rounded-xl bg-transparent px-3 py-2 text-sm font-semibold focus:outline-none" aria-label="Desde cuándo">
        <option value={2}>Últimos 2 días</option><option value={7}>Última semana</option><option value={30}>Último mes</option>
      </select>
      <Boton cargando={ocupado} icono={<Zap className="size-4 fill-amarillo-400 text-amarillo-400" />} onClick={() => hacer({ accion: 'aprender', dias })} className="py-2">Aprender ahora</Boton>
    </div>
  )
}

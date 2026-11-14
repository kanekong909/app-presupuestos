// NUEVO PRESUPUESTO — por chat o por formulario, con el filtro de proveedores. A la derecha (o debajo), «Tus últimos».
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, ClipboardList, Lightbulb, MessageSquareText, Zap } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso, Boton, Cargando, Etiqueta, EstadoTrabajo, Tarjeta, entradaClase } from '../componentes/ui'
import { api, ErrorApi, type CampoFormulario, type Opciones, type Trabajo } from '../lib/api'
import { eur, haceCuanto } from '../lib/formato'
import { useSesion } from '../lib/sesion'

type Modo = 'chat' | 'formulario'

export function Nuevo() {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const opciones = useQuery({ queryKey: ['opciones'], queryFn: () => api<Opciones>('cotizador/opciones'), staleTime: 5 * 60_000 })
  const [modo, setModo] = useState<Modo>('chat')
  const [proveedor, setProveedor] = useState('')
  const [texto, setTexto] = useState('')
  const [linea, setLinea] = useState('FOT')
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const pedir = useMutation({
    mutationFn: (cuerpo: unknown) => api<{ trabajo: Trabajo }>('presupuestos', { metodo: 'POST', cuerpo }),
    onSuccess: (r) => navegar('/trabajos/' + r.trabajo.id),
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido enviar.'),
  })

  const formulario = opciones.data?.formularios[linea]
  const visibles = useMemo(() => (formulario?.campos ?? []).filter((c) => !c.solo_si || Object.entries(c.solo_si).every(([k, v]) => campos[k] === v)), [formulario, campos])

  function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (modo === 'chat') {
      if (texto.trim().length < 5) return setError('Escribe el pedido antes de enviar.')
      return pedir.mutate({ modo: 'chat', texto: texto.trim(), proveedor })
    }
    if (!formulario) return setError('Ese servicio todavía no tiene formulario. Pídelo por el chat.')
    const falta = visibles.find((c) => c.obligatorio && !String(campos[c.nombre] ?? '').trim())
    if (falta) return setError(`Falta: ${falta.nombre}.`)
    const datos = Object.fromEntries(visibles.filter((c) => String(campos[c.nombre] ?? '').trim()).map((c) => [c.nombre, campos[c.nombre].trim()]))
    pedir.mutate({ modo: 'formulario', linea, campos: datos, proveedor })
  }

  const hora = new Date().getHours()
  const saludo = hora < 13 ? 'Buenos días' : hora < 20 ? 'Buenas tardes' : 'Buenas noches'

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Etiqueta>{saludo}, {usuario?.nombre.split(' ')[0]}</Etiqueta>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-tinta sm:text-4xl">Nuevo presupuesto</h1>
          <p className="mt-2 text-gris-500">Escríbelo como te lo cuenta el cliente, o rellena el formulario.</p>
        </motion.div>

        <form onSubmit={enviar}>
          <Tarjeta className="mt-7 p-5 sm:p-7">
            {/* Chat / Formulario */}
            <div className="inline-flex rounded-xl bg-gris-100 p-1">
              {([['chat', 'Chat', MessageSquareText], ['formulario', 'Formulario', ClipboardList]] as const).map(([m, t, Icono]) => (
                <button key={m} type="button" onClick={() => { setModo(m); setError('') }}
                  className={clsx('relative flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors', modo === m ? 'text-azul-700' : 'text-gris-500 hover:text-tinta')}>
                  {modo === m && <motion.span layoutId="modo" className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
                  <Icono className="relative size-4" /><span className="relative">{t}</span>
                </button>
              ))}
            </div>

            {/* Proveedores */}
            <div className="mt-6">
              <Etiqueta>Material de</Etiqueta>
              <div className="mt-2 flex flex-wrap gap-2">
                {['', ...(opciones.data?.proveedores ?? [])].map((p) => (
                  <button key={p || 'todos'} type="button" onClick={() => setProveedor(p)}
                    className={clsx('rounded-full border px-3.5 py-1.5 text-sm font-semibold transition',
                      proveedor === p ? 'border-azul-500 bg-azul-500 text-white shadow-sm' : 'border-gris-200 bg-white text-gris-600 hover:border-azul-200 hover:text-azul-700')}>
                    {p || 'Todos'}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[13px] text-gris-500">{proveedor ? `Solo material de ${proveedor}. Lo que no tenga sale como PENDIENTE DE DATO.` : 'Busca en todos los proveedores.'}</p>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {modo === 'chat' ? (
                <motion.div key="chat" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="mt-6">
                  <div className="relative">
                    <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6} maxLength={opciones.data?.texto.max ?? 4000}
                      placeholder={'Ejemplo: Instalar 3 splits: salón de 40 m² con 3 m extra de tubería; habitación 1 de 25 m² con bomba de condensados…'}
                      className={entradaClase + ' min-h-40 resize-y leading-relaxed'} />
                    <span className="cifras pointer-events-none absolute bottom-3 right-4 text-xs text-gris-400">{texto.length} / {opciones.data?.texto.max ?? 4000}</span>
                  </div>
                  <div className="mt-3 flex items-start gap-2 text-[13px] text-gris-500">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-amarillo-600" />
                    <span>Puedes añadir instrucciones con <b className="font-semibold text-tinta">«nota clim: …»</b>, por ejemplo «nota clim: usa material de OBRAMAT».</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {(opciones.data?.ejemplos ?? []).map((ej) => (
                      <button key={ej} type="button" onClick={() => setTexto(ej)} className="rounded-lg bg-azul-50 px-3 py-1.5 text-[13px] font-medium text-azul-700 transition hover:bg-azul-100">{ej}</button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div key="form" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="mt-6">
                  <Etiqueta>Servicio</Etiqueta>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Object.entries(opciones.data?.lineas ?? {}).map(([k, v]) => (
                      <button key={k} type="button" onClick={() => setLinea(k)}
                        className={clsx('rounded-xl border px-4 py-2 text-sm font-semibold transition', linea === k ? 'border-azul-500 bg-azul-50 text-azul-700' : 'border-gris-200 text-gris-600 hover:border-azul-200')}>
                        {v}
                      </button>
                    ))}
                  </div>
                  {formulario ? (
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      <AnimatePresence initial={false}>
                        {visibles.map((c) => (
                          <motion.div key={c.nombre} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}
                            className={c.tipo === 'texto_largo' || c.tipo === 'texto' ? 'sm:col-span-2' : ''}>
                            <Campo c={c} valor={campos[c.nombre] ?? ''} cambiar={(v) => setCampos({ ...campos, [c.nombre]: v })} />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <div className="mt-5"><Aviso tono="info">Este servicio todavía no tiene formulario. <button type="button" className="font-bold underline" onClick={() => setModo('chat')}>Pídelo por el chat</button>.</Aviso></div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {error && <div className="mt-5"><Aviso>{error}</Aviso></div>}
            <Boton type="submit" cargando={pedir.isPending} className="mt-7 w-full py-3.5 text-base" icono={<Zap className="size-[18px] fill-amarillo-400 text-amarillo-400" />}>
              Generar presupuesto
            </Boton>
          </Tarjeta>
        </form>
      </div>

      <Ultimos />
    </div>
  )
}

function Campo({ c, valor, cambiar }: { c: CampoFormulario; valor: string; cambiar: (v: string) => void }) {
  const id = 'campo-' + c.nombre
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{c.nombre}{c.obligatorio && <span className="text-rojo"> *</span>}</label>
      {c.tipo === 'opciones' ? (
        <div className="flex flex-wrap gap-2">
          {(c.opciones ?? []).map((o) => (
            <button key={o} type="button" onClick={() => cambiar(valor === o ? '' : o)}
              className={clsx('rounded-lg border px-3 py-2 text-sm font-semibold capitalize transition', valor === o ? 'border-azul-500 bg-azul-500 text-white' : 'border-gris-200 bg-white text-gris-600 hover:border-azul-200')}>
              {o}
            </button>
          ))}
        </div>
      ) : c.tipo === 'texto_largo' ? (
        <textarea id={id} className={entradaClase + ' min-h-24'} value={valor} maxLength={c.max} onChange={(e) => cambiar(e.target.value)} />
      ) : (
        <input id={id} className={entradaClase + (c.tipo === 'numero' ? ' cifras' : '')} value={valor} onChange={(e) => cambiar(e.target.value)}
          inputMode={c.tipo === 'numero' ? (c.decimales ? 'decimal' : 'numeric') : 'text'} />
      )}
    </div>
  )
}

/** «Tus últimos»: lo que has pedido, con su estado. Se actualiza solo mientras alguno se está haciendo. */
function Ultimos() {
  const q = useQuery({
    queryKey: ['trabajos'],
    queryFn: () => api<{ trabajos: Trabajo[] }>('trabajos?cuantos=8'),
    refetchInterval: (query) => (query.state.data?.trabajos.some((t) => t.estado === 'pendiente' || t.estado === 'procesando') ? 3000 : false),
  })
  return (
    <aside className="lg:pt-[84px]">
      <Etiqueta>Tus últimos</Etiqueta>
      <Tarjeta className="mt-3 overflow-hidden">
        {q.isLoading ? <Cargando /> : !q.data?.trabajos.length ? (
          <p className="p-5 text-sm text-gris-500">Todavía no has pedido ninguno. El primero aparecerá aquí.</p>
        ) : (
          <ul className="divide-y divide-gris-100">
            {q.data.trabajos.map((t, i) => (
              <motion.li key={t.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                <Link to={'/trabajos/' + t.id} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-azul-50/50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-tinta">{t.resumen || '(sin texto)'}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-gris-500">
                      <EstadoTrabajo estado={t.estado} />
                      {t.resultado?.numero && <span className="font-semibold text-azul-600">{t.resultado.numero}</span>}
                      <span>{haceCuanto(t.creado_en)}</span>
                    </div>
                  </div>
                  <div className="cifras text-right text-sm font-bold text-tinta">{t.total !== null ? eur(t.total) : ''}</div>
                  <ChevronRight className="size-4 text-gris-300 transition group-hover:translate-x-0.5 group-hover:text-azul-500" />
                </Link>
              </motion.li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </aside>
  )
}

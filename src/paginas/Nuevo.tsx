// NUEVO PRESUPUESTO — se escribe el pedido como lo cuenta el cliente; la IA lo interpreta y pasa a confirmarlo.
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { ChevronDown, ChevronRight, Home, LayoutGrid, Lightbulb, Plug, PlugZap, ShieldCheck, Sparkles, Sun, Wind, Wrench, Zap, type LucideIcon } from 'lucide-react'
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { CamposCliente, clienteVacio, desdeBuscado, type DatosCliente } from '../componentes/CamposCliente'
import { CondicionesPago, problemaPago, type CondicionesPagoDatos } from '../componentes/CondicionesPago'
import { BuscadorCliente } from '../componentes/BuscadorCliente'
import { BuscadorServicioClim, type ServicioElegido } from '../componentes/BuscadorServicioClim'
import { Dictado, type ControlDictado } from '../componentes/Dictado'
import { EstadoPresupuestoChip, Trabajando } from '../componentes/estados'
import { api, ErrorApi, type Presupuesto, type ResumenPresupuesto } from '../lib/api'
import { eur, fecha } from '../lib/formato'
import { useSesion } from '../lib/sesion'

const EJEMPLOS: { titulo: string; icono: LucideIcon; tono: 'azul' | 'amarillo'; texto: string }[] = [
  { titulo: 'Cargador de coche', icono: PlugZap, tono: 'azul', texto: 'Quiero un cargador de coche eléctrico de unos 7 kW en mi vivienda, a unos 20 m del cuadro.' },
  { titulo: 'Cuadro eléctrico', icono: LayoutGrid, tono: 'amarillo', texto: 'Cambiar el cuadro eléctrico de un piso y poner un diferencial y 4 magnetotérmicos nuevos.' },
  { titulo: 'Fotovoltaica', icono: Sun, tono: 'amarillo', texto: 'Instalación fotovoltaica de 5 kW para una casa, con batería.' },
  { titulo: 'Aire acondicionado', icono: Wind, tono: 'azul', texto: 'Instalación de dos splits de pared, uno en la habitación y otro en el salón, con 3 m de tubería cada uno.' },
  { titulo: 'Avería', icono: Wrench, tono: 'amarillo', texto: 'Se ha ido la luz de toda la vivienda y ha saltado el automático general.' },
  { titulo: 'Punto de enchufe', icono: Plug, tono: 'azul', texto: 'Cambiar un enchufe Schuko por uno nuevo en el salón, con 5 metros de cable de 2,5 mm² desde la caja de registro.' },
]

const PASOS = ['Cuéntalo', 'Revisa lo entendido', 'Calcula precios', 'Descarga el PDF']

/** El icono de cada área de trabajo, para reconocer los presupuestos de un vistazo. */
function iconoDeArea(area: string | null): LucideIcon {
  const a = (area ?? '').toLowerCase()
  if (a.includes('vehículo') || a.includes('vehiculo')) return PlugZap
  if (a.includes('climat')) return Wind
  if (a.includes('fotovolt')) return Sun
  if (a.includes('domót') || a.includes('domot')) return Home
  if (a.includes('segur') || a.includes('incendio')) return ShieldCheck
  return Zap
}

export function Nuevo() {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const [texto, setTexto] = useState('')
  const textoAhora = useRef('')   // el texto al instante (el del estado llega un momento después)
  textoAhora.current = texto
  const dictado = useRef<ControlDictado | null>(null)
  const [cerrandoDictado, setCerrandoDictado] = useState(false)
  const [datos, setDatos] = useState<DatosCliente>(clienteVacio)
  const [pago, setPago] = useState<CondicionesPagoDatos | null>(null)
  const [nota, setNota] = useState('')
  const [servicio, setServicio] = useState<{ id: number; codigo: string } | null>(null)   // el servicio de Servicios Clim del que sale el pedido
  const [mas, setMas] = useState(false)   // en móvil los datos del cliente van plegados; en pantalla ancha siempre se ven
  const [error, setError] = useState('')
  const ultimos = useQuery({ queryKey: ['presupuestos', 'ultimos'], queryFn: () => api<{ presupuestos: ResumenPresupuesto[] }>('presupuestos?limite=5') })

  const crear = useMutation({
    mutationFn: (cuerpo: unknown) => api<{ presupuesto: Presupuesto }>('presupuestos?segundo_plano=1', { metodo: 'POST', cuerpo }),   // contesta al momento; la IA lo interpreta por detrás (la página del presupuesto espera)
    onSuccess: (r) => navegar('/presupuestos/' + r.presupuesto.id),
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido enviar.'),
  })

  async function enviar(e?: FormEvent) {
    e?.preventDefault()
    setError('')
    // Si el micrófono está abierto, se para y se espera a lo último que se dijo: no hace falta pararlo antes de enviar
    if (dictado.current?.escuchando()) {
      setCerrandoDictado(true)
      await dictado.current.terminar()
      setCerrandoDictado(false)
    }
    const texto = textoAhora.current
    if (texto.trim().length < 5) return setError('Escribe el pedido antes de continuar.')
    const falloPago = problemaPago(pago)
    if (falloPago) return setError('Condiciones de pago: ' + falloPago)
    crear.mutate({ texto: texto.trim(), ...Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, v.trim()])), condiciones_pago: pago, nota: nota.trim(), servicio_clim: servicio, canal: 'web' })
  }
  const alTeclear = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); enviar() } }

  const hora = new Date().getHours()
  const saludo = hora < 13 ? 'Buenos días' : hora < 20 ? 'Buenas tardes' : 'Buenas noches'
  const lista = ultimos.data?.presupuestos ?? []
  const porRevisar = lista.filter((p) => p.estado === 'REVISION').length
  const borradores = lista.filter((p) => p.estado === 'BORRADOR').length

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <Trabajando visible={crear.isPending} mensajes={['Leyendo el pedido…', 'Entendiendo qué hace falta…', 'Detectando lo que falta por saber…', 'Preparando el resumen…']} />

      <form onSubmit={enviar} className="flex min-w-0 flex-col gap-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Etiqueta>{saludo}, {usuario?.nombre.split(' ')[0]}</Etiqueta>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-tinta sm:text-4xl">Nuevo presupuesto</h1>
          <p className="mt-2 max-w-xl text-gris-500">Escríbelo como te lo cuenta el cliente. Yo lo entiendo y te lo enseño para que lo confirmes.</p>
        </motion.div>

        {/* Cómo funciona: 4 pasos */}
        <ol className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]" aria-label="Pasos">
          {PASOS.map((p, i) => (
            <li key={p} className={clsx('flex items-center gap-2', i === 0 ? 'font-semibold text-tinta' : 'font-medium text-gris-500')}>
              <span className={clsx('grid size-6 place-items-center rounded-full text-xs font-bold', i === 0 ? 'bg-azul-500 text-white' : 'bg-gris-100 text-gris-600')}>{i + 1}</span>
              <span className={i === 0 ? '' : 'max-sm:hidden'}>{p}</span>
            </li>
          ))}
        </ol>

        {/* Empezar desde un servicio ya hecho en Servicios Clim */}
        <BuscadorServicioClim alElegir={(s: ServicioElegido) => {
          setServicio({ id: s.id, codigo: s.codigo })
          setTexto((x) => (x.trim() ? x.replace(/\s+$/, '') + '\n\n' : '') + s.texto)
          if (s.cliente) { setDatos(desdeBuscado({ ...s.cliente })); setMas(true) }
        }} />
        {servicio && (
          <div className="-mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-azul-50 px-4 py-2.5 text-sm text-azul-700">
            <span>Pedido a partir del servicio <strong>{servicio.codigo}</strong> de Servicios Clim.</span>
            <button type="button" onClick={() => setServicio(null)} className="text-xs font-semibold underline">Quitar el vínculo</button>
          </div>
        )}

        {/* El pedido */}
        <Tarjeta className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-6">
            <label htmlFor="pedido" className="text-[15px] font-bold">El pedido</label>
            <span className="text-xs text-gris-500 max-sm:hidden">Ctrl + Enter para interpretar</span>
          </div>
          <div className="px-5 pt-3 sm:px-6">
            <textarea id="pedido" className={entradaClase + ' min-h-44 resize-y leading-relaxed sm:min-h-48'} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={alTeclear}
              placeholder="Ej.: Quiero instalar un cargador de coche eléctrico de 7 kW en mi casa, el garaje está a unos 20 metros del cuadro…" autoFocus />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 pb-4 pt-3 sm:px-6">
            <Dictado etiqueta="Dictar con la voz" control={dictado} alTexto={(t) => setTexto((x) => { const n = (x.trim() ? x.replace(/\s+$/, '') + ' ' : '') + t; textoAhora.current = n; return n })} />
            <p className="min-w-52 flex-1 text-[13px] leading-snug text-gris-600">Cuantos más datos des, mejor: cantidades, medidas, marca y si hay que instalar.</p>
            <Boton type="submit" cargando={crear.isPending || cerrandoDictado} className="ml-auto shrink-0 whitespace-nowrap !px-6 !py-3 max-lg:hidden" icono={<Sparkles className="size-5" />}>Interpretar pedido</Boton>
          </div>
        </Tarjeta>

        {error && <Aviso>{error}</Aviso>}

        {/* Datos del cliente */}
        <Tarjeta className="px-5 py-4 sm:px-6">
          <button type="button" aria-expanded={mas} onClick={() => setMas(!mas)} className="flex w-full items-center justify-between gap-3 text-left lg:pointer-events-none">
            <span className="text-[15px] font-bold">Datos del cliente <span className="font-medium text-gris-500">· opcional</span></span>
            <span className="flex items-center gap-2 text-xs text-gris-500">
              <span className="max-lg:hidden">Salen en el PDF; se pueden cambiar después</span>
              <ChevronDown className={clsx('size-4 text-azul-600 transition-transform lg:hidden', mas && 'rotate-180')} />
            </span>
          </button>
          <div className={clsx('mt-3.5 flex-col gap-3', mas ? 'flex' : 'hidden lg:flex')}>
            <BuscadorCliente alElegir={(c) => { setDatos(desdeBuscado(c)); setMas(true) }} />
            <CamposCliente d={datos} poner={setDatos} />
          </div>
        </Tarjeta>

        {/* Condiciones de pago */}
        <Tarjeta className="px-5 py-4 sm:px-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <span className="text-[15px] font-bold">Forma de pago <span className="font-medium text-gris-500">· opcional</span></span>
            <span className="text-xs text-gris-500 max-lg:hidden">Sale desglosada en el PDF; se puede cambiar después</span>
          </div>
          <CondicionesPago valor={pago} onChange={setPago} prefijo="nuevo-pago" />
        </Tarjeta>

        {/* Notas */}
        <Tarjeta className="px-5 py-4 sm:px-6">
          <label htmlFor="nota-nuevo" className="text-[15px] font-bold">Nota para el cliente <span className="font-medium text-gris-500">· opcional</span></label>
          <p className="mb-2 mt-0.5 text-xs text-gris-500">Sale en el PDF. Las notas habituales de cada tipo de trabajo se añaden solas al calcular, y luego puedes elegir más de la biblioteca.</p>
          <textarea id="nota-nuevo" rows={2} maxLength={2000} className={entradaClase + ' text-sm'} placeholder="Por ejemplo: el cliente aporta el material eléctrico." value={nota} onChange={(e) => setNota(e.target.value)} />
        </Tarjeta>

        {/* Ejemplos */}
        <section aria-labelledby="ejemplos">
          <h2 id="ejemplos" className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-gris-500"><Lightbulb className="size-3.5" /> O empieza desde un ejemplo</h2>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-2 lg:overflow-visible xl:grid-cols-3">
            {EJEMPLOS.map((e) => (
              <button key={e.titulo} type="button" onClick={() => { setTexto(e.texto); document.getElementById('pedido')?.focus() }}
                className="flex w-52 shrink-0 snap-start flex-col gap-2 rounded-2xl border border-gris-200 bg-white p-3.5 text-left transition hover:border-azul-200 hover:bg-azul-50/40 lg:w-auto">
                <span className="flex items-center gap-2.5 text-sm font-bold">
                  <span className={clsx('grid size-8 place-items-center rounded-[10px]', e.tono === 'azul' ? 'bg-azul-50 text-azul-600' : 'bg-amarillo-100 text-[#8a5a00]')}><e.icono className="size-[18px]" /></span>
                  {e.titulo}
                </span>
                <span className="line-clamp-2 text-[13px] leading-snug text-gris-600">{e.texto}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Móvil: el botón queda fijo sobre el menú inferior */}
        <div className="sticky bottom-[4.75rem] z-10 -mx-4 border-t border-gris-200 bg-gris-50/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">
          <Boton type="submit" cargando={crear.isPending || cerrandoDictado} className="w-full !py-3.5 text-base" icono={<Sparkles className="size-5" />}>Interpretar pedido</Boton>
        </div>
      </form>

      {/* Tus presupuestos */}
      <aside className="flex min-w-0 flex-col gap-4 lg:max-w-[400px]">
        <Tarjeta className="overflow-hidden">
          <div className="flex items-center justify-between px-5 pb-3 pt-4">
            <h2 className="font-display text-base font-bold">Tus presupuestos</h2>
            <Link to="/presupuestos" className="text-[13px] font-semibold text-azul-600 hover:underline">Ver todos →</Link>
          </div>
          {(porRevisar > 0 || borradores > 0) && (
            <div className="flex flex-wrap gap-2 px-5 pb-3.5">
              {porRevisar > 0 && <span className="inline-flex items-center gap-1.5 rounded-full bg-amarillo-100 px-2.5 py-1 text-xs font-bold text-[#7a4e00]"><span className="size-[7px] rounded-full bg-amarillo-400" />{porRevisar} por revisar</span>}
              {borradores > 0 && <span className="inline-flex items-center gap-1.5 rounded-full bg-gris-100 px-2.5 py-1 text-xs font-bold text-gris-600"><span className="size-[7px] rounded-full bg-gris-400" />{borradores} {borradores === 1 ? 'borrador' : 'borradores'}</span>}
            </div>
          )}
          {ultimos.isLoading && <div className="border-t border-gris-100"><Cargando /></div>}
          {ultimos.data && lista.length === 0 && <p className="border-t border-gris-100 p-5 text-sm text-gris-500">Aún no hay presupuestos. El primero, aquí a la izquierda.</p>}
          <ul className="border-t border-gris-100">
            {lista.map((p) => {
              const Icono = iconoDeArea(p.grupo_principal)
              const borrador = p.estado === 'BORRADOR'
              return (
                <li key={p.id} className="border-b border-gris-100 last:border-b-0">
                  <Link to={'/presupuestos/' + p.id} className={clsx('group flex items-center gap-3 px-5 py-3 transition hover:bg-azul-50/40', borrador && 'bg-gris-50/60')}>
                    <span className={clsx('grid size-9 shrink-0 place-items-center rounded-[11px]', borrador ? 'bg-gris-100 text-gris-600' : 'bg-azul-50 text-azul-600')}><Icono className="size-[18px]" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{p.numero}</div>
                      <div className="truncate text-xs text-gris-500">{[p.cliente || p.grupo_principal || 'Sin cliente', fecha(p.created_at)].join(' · ')}</div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {borrador
                        ? <span className="flex items-center gap-0.5 text-xs font-bold text-azul-600">Continuar <ChevronRight className="size-3.5 transition group-hover:translate-x-0.5" /></span>
                        : <span className="cifras text-sm font-bold">{Number(p.total) > 0 ? eur(p.total) : ''}</span>}
                      <EstadoPresupuestoChip estado={p.estado} />
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Tarjeta>

        <div className="flex gap-3 rounded-2xl border border-amarillo-300/60 bg-amarillo-100/50 p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-amarillo-400 text-azul-900"><Lightbulb className="size-[18px]" /></span>
          <p className="text-[13px] leading-relaxed text-gris-600"><strong className="mb-0.5 block text-sm text-tinta">Consejo</strong>No hace falta ser técnico: cuéntalo con tus palabras. Si falta algún dato, te lo preguntaré antes de calcular.</p>
        </div>
      </aside>
    </div>
  )
}

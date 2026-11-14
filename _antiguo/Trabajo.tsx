// EL PROGRESO — el circuito se va encendiendo mientras se hace el presupuesto. Al acabar, el total «cuenta» y lleva a lo siguiente.
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Clock, ExternalLink, FileText, MessageCircleQuestion, RotateCcw } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Circuito, PASOS_EDICION, PASOS_PRESUPUESTO } from '../componentes/Circuito'
import { NumeroAnimado } from '../componentes/NumeroAnimado'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta } from '../componentes/ui'
import { api, type Trabajo as TipoTrabajo } from '../lib/api'
import { duracion } from '../lib/formato'

export function Trabajo() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const q = useQuery({
    queryKey: ['trabajo', id],
    queryFn: () => api<{ trabajo: TipoTrabajo }>('trabajos/' + id).then((r) => r.trabajo),
    refetchInterval: (query) => (['listo', 'error'].includes(query.state.data?.estado ?? '') ? false : 1500),
  })
  if (q.isLoading) return <Cargando texto="Buscando el presupuesto…" />
  if (q.error || !q.data) return <Aviso>{(q.error as Error)?.message ?? 'No encuentro este presupuesto.'}</Aviso>

  const t = q.data
  const pasos = t.tipo === 'edicion' ? PASOS_EDICION : PASOS_PRESUPUESTO
  const actual = t.paso ? pasos.findIndex((p) => p.clave === t.paso) : t.estado === 'procesando' ? 0 : -1
  const r = t.resultado
  // al acabar, el tiempo que tardó de verdad (no el que lleva desde que se pidió)
  const tardo = t.terminado_en && t.creado_en ? Math.max(0, Math.round((new Date(t.terminado_en).getTime() - new Date(t.creado_en).getTime()) / 1000)) : t.segundos
  const titulo = t.estado === 'listo' ? (r?.generado === false ? 'No se ha podido presupuestar' : '¡Presupuesto listo!') : t.estado === 'error' ? 'Algo ha fallado' : t.tipo === 'edicion' ? 'Guardando la versión nueva' : 'Preparando tu presupuesto'

  return (
    <div>
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 transition hover:text-azul-600"><ArrowLeft className="size-4" /> Nuevo presupuesto</Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <Tarjeta className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Etiqueta>{t.tipo === 'edicion' ? 'Edición' : 'Presupuesto'}</Etiqueta>
              <motion.h1 key={titulo} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">{titulo}</motion.h1>
            </div>
            <div className="cifras flex shrink-0 items-center gap-1.5 rounded-full bg-gris-100 px-3 py-1.5 text-sm font-semibold text-gris-600">
              <Clock className="size-4" /> {duracion(tardo)}
            </div>
          </div>
          {t.tardando && <div className="mt-4"><Aviso tono="info">Está tardando más de lo normal. Puedes cerrar esta página: el presupuesto sigue y lo encontrarás en «Tus últimos».</Aviso></div>}
          <div className="mt-7"><Circuito pasos={pasos} actual={actual} estado={t.estado} /></div>
        </Tarjeta>

        {/* en el móvil, al acabar, el resultado va primero (sin tener que bajar) */}
        <div className={'flex flex-col gap-6' + (t.estado === 'listo' || t.estado === 'error' ? ' order-first lg:order-none' : '')}>
          {t.estado === 'listo' && r ? <Resultado t={t} alPreguntas={() => navegar('/preguntas/' + r.preguntas_id)} alPresupuesto={() => navegar('/presupuestos/' + r.presupuesto_id)} />
            : t.estado === 'listo' ? (
              // listo, pero sin saber adónde ir (no debería pasar): que no se quede esperando
              <Tarjeta className="p-6 sm:p-8">
                <Aviso tono="info">El presupuesto está hecho, pero no encuentro su enlace desde aquí. Lo tienes en el Registro.</Aviso>
                <Boton variante="secundario" className="mt-5" onClick={() => navegar('/registro')}>Ir al Registro</Boton>
              </Tarjeta>
            )
            : t.estado === 'error' ? (
              <Tarjeta className="p-6 sm:p-8">
                <Aviso>{t.error ?? 'No se ha podido hacer el presupuesto.'}</Aviso>
                <Boton variante="secundario" className="mt-5" icono={<RotateCcw className="size-4" />} onClick={() => navegar('/')}>Volver a pedirlo</Boton>
              </Tarjeta>
            ) : (
              <Tarjeta className="p-6 sm:p-8">
                <Etiqueta>Mientras tanto</Etiqueta>
                <p className="mt-2 text-[15px] leading-relaxed text-gris-600">Suele tardar alrededor de un minuto. Esta página se actualiza sola; si la cierras, el presupuesto sigue haciéndose y lo encontrarás en <b className="text-tinta">«Tus últimos»</b>.</p>
              </Tarjeta>
            )}
          {t.resumen && (
            <Tarjeta className="p-6 sm:p-8">
              <Etiqueta>Pedido</Etiqueta>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-tinta">{t.resumen}</p>
            </Tarjeta>
          )}
        </div>
      </div>
    </div>
  )
}

function Resultado({ t, alPreguntas, alPresupuesto }: { t: TipoTrabajo; alPreguntas: () => void; alPresupuesto: () => void }) {
  const r = t.resultado!
  if (!r.generado) {
    return (
      <Tarjeta className="p-6 sm:p-8">
        <Aviso>{r.mensaje ?? 'El cotizador no ha podido hacer este presupuesto.'}</Aviso>
        {r.url_interno && <a href={r.url_interno} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-azul-600 hover:underline">Ver el detalle <ExternalLink className="size-3.5" /></a>}
      </Tarjeta>
    )
  }
  return (
    <motion.div initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 22 }}>
      <div className="plano-oscuro relative overflow-hidden rounded-2xl p-6 text-white shadow-flota sm:p-8">
        <motion.div className="absolute -right-10 -top-10 size-40 rounded-full bg-amarillo-400/25 blur-3xl" animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 4, repeat: Infinity }} />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-azul-200">Total con IVA</span>
            {r.numero && <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-amarillo-300 ring-1 ring-white/15">{r.numero}</span>}
          </div>
          <div className="mt-2 font-display text-[42px] font-extrabold leading-none tracking-tight sm:text-5xl">
            {r.total !== null ? <NumeroAnimado valor={r.total} /> : '—'}
          </div>
          <p className="mt-3 text-sm text-azul-100/80">
            {r.siguiente === 'preguntas' ? `Faltan ${r.num_preguntas} ${r.num_preguntas === 1 ? 'dato' : 'datos'} para cerrarlo.` : r.cerrado ? 'Cerrado: no falta ningún dato.' : 'Revísalo antes de mandarlo al cliente.'}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {r.siguiente === 'preguntas' ? (
          <>
            <Boton onClick={alPreguntas} icono={<MessageCircleQuestion className="size-[18px]" />} className="sm:col-span-2">Responder {r.num_preguntas} {r.num_preguntas === 1 ? 'pregunta' : 'preguntas'} y recalcular</Boton>
            <Boton variante="secundario" onClick={alPresupuesto} icono={<FileText className="size-4" />} className="sm:col-span-2">Ver el presupuesto tal como está</Boton>
          </>
        ) : (
          <Boton onClick={alPresupuesto} iconoDetras={<ArrowRight className="size-4" />} className="sm:col-span-2">Ver el presupuesto</Boton>
        )}
      </div>
    </motion.div>
  )
}

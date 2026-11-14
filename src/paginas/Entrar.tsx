// ENTRAR — a la izquierda (ordenador), un plano eléctrico que se dibuja solo; a la derecha, el formulario.
import { motion } from 'motion/react'
import { ArrowRight, Eye, EyeOff, Zap } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Aviso, Boton, entradaClase } from '../componentes/ui'
import { ErrorApi } from '../lib/api'
import { useSesion } from '../lib/sesion'

export function Entrar() {
  const { entrar } = useSesion()
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [ver, setVer] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await entrar(usuario, clave)
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No se ha podido entrar.')
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <section className="plano-oscuro relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12">
        <PlanoAnimado />
        <div className="relative inline-flex w-fit items-center rounded-2xl bg-white px-4 py-3 shadow-flota">
          <img src="/logo.png" alt="CLIM ELÉCTRICOS" className="h-11 w-auto" />
        </div>
        <div className="relative max-w-md">
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }}
            className="font-display text-[44px] font-extrabold leading-[1.05] text-white">
            Presupuestos en minutos,<br /><span className="text-amarillo-400">no en horas.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-5 text-lg text-azul-100/80">
            Escribe el pedido como te lo cuenta el cliente. El cotizador lo entiende, busca los precios y monta el presupuesto.
          </motion.p>
        </div>
        <div className="relative text-sm text-azul-100/50">CLIM ELÉCTRICOS · uso interno</div>
      </section>

      <section className="plano flex items-center justify-center px-5 py-12">
        <motion.form onSubmit={enviar} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
          className="w-full max-w-sm rounded-3xl border border-gris-200/80 bg-white p-8 shadow-tarjeta">
          <img src="/logo.png" alt="CLIM ELÉCTRICOS" className="mb-8 h-10 w-auto lg:hidden" />
          <div className="mb-1 inline-flex items-center gap-2 rounded-full bg-amarillo-100 px-3 py-1 text-xs font-bold text-amarillo-600">
            <Zap className="size-3.5 fill-current" /> Cotizador
          </div>
          <h2 className="font-display text-2xl font-extrabold text-tinta">Hola de nuevo</h2>
          <p className="mb-7 mt-1 text-sm text-gris-500">Entra con tu usuario de CLIM.</p>

          <label className="mb-1.5 block text-sm font-semibold" htmlFor="usuario">Usuario</label>
          <input id="usuario" className={entradaClase} autoComplete="username" autoCapitalize="none" autoFocus value={usuario} onChange={(e) => setUsuario(e.target.value)} required />

          <label className="mb-1.5 mt-5 block text-sm font-semibold" htmlFor="clave">Contraseña</label>
          <div className="relative">
            <input id="clave" className={entradaClase + ' pr-12'} type={ver ? 'text' : 'password'} autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
            <button type="button" onClick={() => setVer(!ver)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-gris-400 hover:text-tinta" aria-label={ver ? 'Ocultar la contraseña' : 'Ver la contraseña'}>
              {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          {error && <div className="mt-5"><Aviso>{error}</Aviso></div>}
          <Boton type="submit" cargando={enviando} className="mt-7 w-full" iconoDetras={<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />}>
            Entrar
          </Boton>
        </motion.form>
      </section>
    </div>
  )
}

/** Unas líneas de circuito que se dibujan solas, con una chispa recorriéndolas. */
function PlanoAnimado() {
  const lineas = [
    'M -20 120 H 180 V 260 H 420 V 180 H 700',
    'M -20 420 H 120 V 520 H 360 V 380 H 560 V 470 H 760',
    'M 80 -20 V 60 H 300 V 120',
    'M 520 -20 V 140 H 640 V 300 H 760',
    'M -20 640 H 240 V 560 H 480 V 700',
  ]
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 720 760" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {lineas.map((d, i) => (
        <g key={i}>
          <motion.path d={d} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth={2}
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, delay: i * 0.25, ease: 'easeInOut' }} />
          <motion.path d={d} fill="none" stroke="#FBC646" strokeWidth={2.5} strokeLinecap="round"
            initial={{ pathLength: 0.06, pathOffset: 0, opacity: 0 }}
            animate={{ pathOffset: [0, 1], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 3.2, delay: 2 + i * 0.9, repeat: Infinity, repeatDelay: 2.5, ease: 'easeInOut' }}
            style={{ filter: 'drop-shadow(0 0 6px rgb(251 198 70 / 0.9))' }} />
        </g>
      ))}
      {[[180, 120], [420, 260], [360, 520], [560, 380], [300, 60], [640, 140], [240, 640]].map(([x, y], i) => (
        <motion.circle key={i} cx={x} cy={y} r={4} fill="rgb(255 255 255 / 0.35)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.2 + i * 0.12 }} />
      ))}
    </svg>
  )
}

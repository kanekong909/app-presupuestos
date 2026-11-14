// CONSTRUCTOR — el dibujo de la pantalla de «trabajando…»: un objeto (un cubo, un martillo, una bombilla…) que se va ARMANDO pieza a pieza hasta quedar terminado;
// entonces salta una chispa y empieza otro distinto. Hay 12, y cambian de orden cada vez. Debajo, los pasos de lo que hace la IA, con el avance.
// Todo son dibujos SVG sencillos con los colores de la marca; las piezas entran con un muelle desde distintos lados.
import { clsx } from 'clsx'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'

const AZUL = '#3B6AB9'
const AZUL_CLARO = '#7FA3DB'
const AZUL_OSCURO = '#1E2F57'
const AMARILLO = '#FBC646'
const AMARILLO_OSCURO = '#E0A92B'
const GRIS = '#9AA3B2'
const GRIS_OSCURO = '#4B5468'
const GRIS_CLARO = '#E3E6EC'
const MADERA = '#C98B4B'
const ROJO = '#E5484D'
const VERDE = '#22A06B'

export interface Pieza { de: [number, number]; giro?: number; nodo: ReactNode }
export interface Objeto { nombre: string; transformar?: string; piezas: Pieza[] }

/** Un rayito blanco, la marca de la casa. */
const Rayo = ({ x = 0, y = 0, s = 1, color = '#fff' }: { x?: number; y?: number; s?: number; color?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M7 0 0 13h5l-2 11 9-15h-5.5L11 0Z" fill={color} />
)

export const OBJETOS: Objeto[] = [
  {
    nombre: 'un cubo',
    piezas: [
      { de: [-44, 0], nodo: <polygon points="50,43 80,60 80,96 50,79" fill={AZUL} /> },
      { de: [44, 0], nodo: <polygon points="80,60 110,43 110,79 80,96" fill={AZUL_OSCURO} /> },
      { de: [0, -46], nodo: <polygon points="80,26 110,43 80,60 50,43" fill={AZUL_CLARO} /> },
      { de: [0, 0], giro: -20, nodo: <Rayo x={56} y={54} s={1.3} color={AMARILLO} /> },
    ],
  },
  {
    nombre: 'un martillo',
    transformar: 'rotate(-22 80 64)',
    piezas: [
      { de: [0, 56], nodo: <rect x="73" y="40" width="14" height="68" rx="5" fill={MADERA} /> },
      { de: [0, 56], nodo: <rect x="73" y="76" width="14" height="30" rx="5" fill={AZUL_OSCURO} /> },
      { de: [0, -56], nodo: <rect x="46" y="24" width="68" height="24" rx="5" fill="#6B7587" /> },
      { de: [-46, 0], nodo: <polygon points="46,24 30,32 46,48" fill={GRIS} /> },
      { de: [46, 0], nodo: <rect x="106" y="22" width="12" height="28" rx="3" fill={GRIS_OSCURO} /> },
    ],
  },
  {
    nombre: 'una bombilla',
    piezas: [
      { de: [0, -50], nodo: <g><circle cx="80" cy="46" r="26" fill={GRIS_CLARO} stroke="#C9D0DC" strokeWidth="2.5" /><path d="M68 64h24l-3 20H71Z" fill={GRIS_CLARO} stroke="#C9D0DC" strokeWidth="2.5" strokeLinejoin="round" /></g> },
      { de: [0, 50], nodo: <rect x="70" y="84" width="20" height="8" rx="3" fill={GRIS} /> },
      { de: [0, 50], nodo: <rect x="72" y="93" width="16" height="8" rx="3" fill="#7C8697" /> },
      { de: [0, 50], nodo: <rect x="76" y="102" width="8" height="6" rx="3" fill={GRIS_OSCURO} /> },
      { de: [0, 0], nodo: <path d="M69 56 74 44l6 12 6-12 5 12" fill="none" stroke={AMARILLO_OSCURO} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /> },
      { de: [0, 0], nodo: <g><circle cx="80" cy="46" r="26" fill={AMARILLO} opacity=".85" />{[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1="80" y1="8" x2="80" y2="1" stroke={AMARILLO} strokeWidth="3" strokeLinecap="round" transform={`rotate(${-75 + i * 30} 80 46)`} />)}</g> },
    ],
  },
  {
    nombre: 'un enchufe',
    piezas: [
      { de: [0, 50], nodo: <rect x="40" y="24" width="80" height="76" rx="16" fill="#F3F5F9" stroke="#C9D0DC" strokeWidth="3" /> },
      { de: [0, 0], nodo: <circle cx="80" cy="62" r="29" fill={GRIS_CLARO} stroke="#C9D0DC" strokeWidth="2.5" /> },
      { de: [0, -50], nodo: <g><rect x="66" y="52" width="8" height="20" rx="4" fill={AZUL_OSCURO} /><rect x="86" y="52" width="8" height="20" rx="4" fill={AZUL_OSCURO} /></g> },
      { de: [0, 0], nodo: <g><rect x="75" y="36" width="10" height="6" rx="2" fill={GRIS} /><rect x="75" y="82" width="10" height="6" rx="2" fill={GRIS} /></g> },
      { de: [-30, -30], giro: 220, nodo: <g><circle cx="52" cy="36" r="4" fill={GRIS} /><circle cx="108" cy="88" r="4" fill={GRIS} /><line x1="49.5" y1="36" x2="54.5" y2="36" stroke="#fff" strokeWidth="1.5" /><line x1="105.5" y1="88" x2="110.5" y2="88" stroke="#fff" strokeWidth="1.5" /></g> },
    ],
  },
  {
    nombre: 'un cuadro eléctrico',
    piezas: [
      { de: [0, 52], nodo: <rect x="34" y="12" width="92" height="96" rx="9" fill={GRIS_CLARO} stroke={GRIS} strokeWidth="3" /> },
      { de: [0, 0], nodo: <rect x="43" y="21" width="74" height="78" rx="4" fill="#2B3A66" /> },
      { de: [-50, 0], nodo: <rect x="47" y="48" width="66" height="4" rx="2" fill={GRIS} /> },
      { de: [50, 0], nodo: <rect x="47" y="80" width="66" height="4" rx="2" fill={GRIS} /> },
      { de: [0, -50], nodo: <g>{[0, 1, 2, 3].map((i) => <g key={i}><rect x={50 + i * 16} y="26" width="12" height="22" rx="2" fill="#fff" /><rect x={52.5 + i * 16} y="29" width="7" height="7" rx="1.5" fill={i % 2 ? ROJO : AMARILLO} /></g>)}</g> },
      { de: [0, -50], nodo: <g>{[0, 1, 2].map((i) => <g key={i}><rect x={50 + i * 21} y="58" width="17" height="22" rx="2" fill="#fff" /><rect x={54 + i * 21} y="62" width="9" height="7" rx="1.5" fill={VERDE} /></g>)}</g> },
      { de: [0, 0], giro: 90, nodo: <g><polygon points="98,100 110,100 104,88" fill={AMARILLO} stroke={AMARILLO_OSCURO} strokeWidth="1.5" strokeLinejoin="round" transform="translate(-1 -6)" /><Rayo x={101.5} y={89} s={0.38} color={AZUL_OSCURO} /></g> },
    ],
  },
  {
    nombre: 'un casco',
    piezas: [
      { de: [0, -50], nodo: <path d="M34 76C34 42 56 24 80 24s46 18 46 52Z" fill={AMARILLO} /> },
      { de: [0, 40], nodo: <rect x="26" y="74" width="108" height="13" rx="6.5" fill={AMARILLO_OSCURO} /> },
      { de: [0, -30], nodo: <rect x="72" y="24" width="16" height="52" rx="6" fill="#FFD878" /> },
      { de: [0, 0], giro: -180, nodo: <g><circle cx="80" cy="58" r="10" fill={AZUL_OSCURO} /><Rayo x={76} y={50} s={0.62} color={AMARILLO} /></g> },
      { de: [-24, -12], nodo: <path d="M44 62c1-12 7-20 15-25" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" /> },
    ],
  },
  {
    nombre: 'un destornillador',
    transformar: 'rotate(-38 80 62)',
    piezas: [
      { de: [0, 52], nodo: <rect x="69" y="66" width="22" height="46" rx="10" fill={AMARILLO} /> },
      { de: [0, 52], nodo: <g>{[0, 1, 2].map((i) => <rect key={i} x="69" y={76 + i * 11} width="22" height="5" fill={AZUL} />)}</g> },
      { de: [0, 20], nodo: <rect x="72" y="58" width="16" height="9" rx="2" fill={AZUL_OSCURO} /> },
      { de: [0, -52], nodo: <rect x="76" y="16" width="8" height="43" fill="#B8C0CC" /> },
      { de: [0, -52], nodo: <polygon points="76,16 84,16 82,6 78,6" fill="#8A93A3" /> },
    ],
  },
  {
    nombre: 'unos alicates',
    piezas: [
      { de: [-40, -20], nodo: <line x1="72" y1="12" x2="96" y2="104" stroke="#8A93A3" strokeWidth="11" strokeLinecap="round" /> },
      { de: [40, -20], nodo: <line x1="88" y1="12" x2="64" y2="104" stroke="#6B7587" strokeWidth="11" strokeLinecap="round" /> },
      { de: [0, 0], giro: 270, nodo: <g><circle cx="80" cy="50" r="7" fill={GRIS_OSCURO} /><circle cx="80" cy="50" r="2.4" fill="#fff" /></g> },
      { de: [30, 46], nodo: <line x1="86" y1="72" x2="96" y2="106" stroke={AZUL} strokeWidth="13" strokeLinecap="round" /> },
      { de: [-30, 46], nodo: <line x1="74" y1="72" x2="64" y2="106" stroke={ROJO} strokeWidth="13" strokeLinecap="round" /> },
      { de: [0, -30], nodo: <g stroke={GRIS_OSCURO} strokeWidth="1.6" strokeLinecap="round"><line x1="73" y1="16" x2="79" y2="16" /><line x1="75" y1="22" x2="80" y2="22" /><line x1="81" y1="16" x2="87" y2="16" /><line x1="80" y1="22" x2="85" y2="22" /></g> },
    ],
  },
  {
    nombre: 'un panel solar',
    piezas: [
      { de: [0, 50], nodo: <polygon points="28,92 54,34 134,34 108,92" fill="#2B3A66" stroke="#C9D0DC" strokeWidth="3" strokeLinejoin="round" /> },
      { de: [0, 0], nodo: <g stroke="#5C7DC0" strokeWidth="1.6"><line x1="41" y1="63" x2="121" y2="63" /><line x1="80" y1="34" x2="67" y2="92" /><line x1="107" y1="34" x2="94" y2="92" /><line x1="54" y1="34" x2="41" y2="92" /></g> },
      { de: [0, 50], nodo: <line x1="80" y1="92" x2="80" y2="106" stroke={GRIS} strokeWidth="5" strokeLinecap="round" /> },
      { de: [0, 50], nodo: <rect x="52" y="104" width="56" height="7" rx="3.5" fill={GRIS_OSCURO} /> },
      { de: [30, -40], nodo: <circle cx="134" cy="20" r="11" fill={AMARILLO} /> },
      { de: [0, 0], giro: 180, nodo: <g>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <line key={i} x1="134" y1="3" x2="134" y2="-2" stroke={AMARILLO} strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${i * 45} 134 20)`} />)}</g> },
    ],
  },
  {
    nombre: 'un taladro',
    piezas: [
      { de: [-44, 0], nodo: <rect x="28" y="30" width="68" height="32" rx="11" fill={AZUL} /> },
      { de: [0, 48], nodo: <rect x="44" y="58" width="26" height="46" rx="9" fill={AZUL_OSCURO} /> },
      { de: [0, 50], nodo: <rect x="40" y="100" width="36" height="13" rx="5" fill={GRIS_OSCURO} /> },
      { de: [46, 0], nodo: <rect x="94" y="37" width="17" height="19" rx="3" fill={GRIS} /> },
      { de: [50, 0], nodo: <g><rect x="110" y="44" width="26" height="5" rx="2.5" fill="#8A93A3" />{[0, 1, 2, 3].map((i) => <line key={i} x1={114 + i * 6} y1="44" x2={118 + i * 6} y2="49" stroke="#fff" strokeWidth="1.2" />)}</g> },
      { de: [0, -26], nodo: <rect x="68" y="62" width="7" height="15" rx="3.5" fill={AMARILLO} /> },
    ],
  },
  {
    nombre: 'una llave inglesa',
    transformar: 'rotate(-35 80 60)',
    piezas: [
      { de: [0, 54], nodo: <rect x="71" y="48" width="18" height="64" rx="8" fill={GRIS} /> },
      { de: [0, -30], nodo: <rect x="54" y="36" width="52" height="16" rx="6" fill="#8A93A3" /> },
      { de: [-40, -20], nodo: <rect x="54" y="8" width="17" height="34" rx="5" fill="#8A93A3" /> },
      { de: [40, -20], nodo: <rect x="89" y="16" width="17" height="26" rx="5" fill={GRIS_OSCURO} /> },
      { de: [0, 0], giro: 360, nodo: <g><circle cx="80" cy="44" r="6.5" fill={AMARILLO} stroke={AMARILLO_OSCURO} strokeWidth="1.5" /><line x1="80" y1="39" x2="80" y2="49" stroke={AMARILLO_OSCURO} strokeWidth="1.5" /></g> },
    ],
  },
  {
    nombre: 'una casita',
    piezas: [
      { de: [0, 52], nodo: <rect x="38" y="58" width="84" height="50" rx="3" fill="#F3E3C3" stroke="#D9C79E" strokeWidth="2" /> },
      { de: [0, -52], nodo: <polygon points="28,62 80,20 132,62" fill={ROJO} strokeLinejoin="round" /> },
      { de: [0, 30], nodo: <rect x="71" y="76" width="20" height="32" rx="2" fill={MADERA} /> },
      { de: [-30, 0], nodo: <g><rect x="46" y="68" width="18" height="18" rx="2" fill="#BFE0F5" stroke="#fff" strokeWidth="2" /><line x1="55" y1="68" x2="55" y2="86" stroke="#fff" strokeWidth="2" /><line x1="46" y1="77" x2="64" y2="77" stroke="#fff" strokeWidth="2" /></g> },
      { de: [30, -30], nodo: <rect x="104" y="28" width="12" height="26" rx="2" fill={GRIS_OSCURO} /> },
      { de: [0, 0], giro: -60, nodo: <g><circle cx="132" cy="22" r="9" fill={AMARILLO} /><Rayo x={128.4} y={15.5} s={0.5} color={AZUL_OSCURO} /></g> },
    ],
  },
]

const mezclar = <T,>(l: T[]): T[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const PIEZA_MS = 850     // lo que tarda en entrar cada pieza
const PAUSA_MS = 1700    // cuánto se queda terminado antes de empezar el siguiente
const desde: CSSProperties = { transformBox: 'fill-box', transformOrigin: 'center' } as CSSProperties

/** Dónde está cada paso a lo largo de la pista (en %). */
const posicion = (paso: number, total: number) => (total <= 1 ? 50 : 6 + (paso / (total - 1)) * 88)

export function Constructor({ pasos, paso }: { pasos: string[]; paso: number }) {
  const reducido = !!useReducedMotion()
  const orden = useMemo(() => mezclar(OBJETOS.map((_, i) => i)), [])
  const [vuelta, setVuelta] = useState(0)    // cuántos objetos se han hecho
  const [n, setN] = useState(reducido ? 99 : 1)   // piezas puestas del objeto actual
  const objeto = OBJETOS[orden[vuelta % orden.length]]
  const total = objeto.piezas.length
  const listo = n >= total

  useEffect(() => {
    const t = setTimeout(() => {
      if (!listo) setN((x) => x + 1)
      else { setVuelta((v) => v + 1); setN(reducido ? 99 : 1) }
    }, listo ? (reducido ? 4000 : PAUSA_MS) : PIEZA_MS)
    return () => clearTimeout(t)
  }, [n, listo, vuelta, reducido])

  return (
    <div className="mx-auto w-full select-none" aria-hidden="true">
      <div className="relative mx-auto h-[8.5rem] w-52">
        <AnimatePresence mode="wait">
          <motion.div key={vuelta} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.88 }} transition={{ duration: 0.25 }}>
            <svg viewBox="0 0 160 120" className="size-full overflow-visible">
              <motion.g animate={listo && !reducido ? { scale: [1, 1.07, 1] } : { scale: 1 }} transition={{ duration: 0.55 }} style={desde}>
                <g transform={objeto.transformar}>
                  {objeto.piezas.slice(0, Math.min(n, total)).map((p, k) => (
                    <motion.g key={k} initial={reducido ? false : { opacity: 0, x: p.de[0], y: p.de[1], scale: 0.7, rotate: p.giro ?? 0 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 230, damping: 17 }} style={desde}>
                      {p.nodo}
                    </motion.g>
                  ))}
                </g>
              </motion.g>
              {listo && !reducido && <Chispas />}
            </svg>
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mt-1 text-center text-[11px] font-semibold uppercase tracking-wide text-gris-400">{listo ? '¡Listo!' : `Armando ${objeto.nombre}…`}</p>

      {/* los pasos de lo que hace la IA */}
      <div className="relative mx-auto mt-3 h-6 w-full">
        <div className="absolute inset-x-[6%] top-[0.6rem] h-1.5 rounded-full bg-gris-100" />
        <motion.div className="absolute left-[6%] top-[0.6rem] h-1.5 rounded-full bg-azul-500" initial={false}
          animate={{ width: `${Math.max(0, posicion(paso, pasos.length) - 6)}%` }} transition={{ duration: 0.9, ease: [0.45, 0, 0.2, 1] }} />
        {pasos.map((_, k) => {
          const hecho = k < paso || (k === paso && paso >= pasos.length - 1)
          return (
            <div key={k} className="absolute top-[0.2rem]" style={{ left: `${posicion(k, pasos.length)}%`, transform: 'translateX(-50%)' }}>
              <motion.span initial={false} animate={{ scale: k === paso ? 1.15 : 1 }}
                className={clsx('grid size-[18px] place-items-center rounded-full border-2 text-white', hecho ? 'border-azul-500 bg-azul-500' : k === paso ? 'border-amarillo-400 bg-white' : 'border-gris-200 bg-white')}>
                {hecho && <Check className="size-2.5" strokeWidth={4} />}
              </motion.span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Cuatro chispas que saltan cuando el objeto queda terminado. */
function Chispas() {
  const sitios = [[24, 20], [138, 26], [18, 92], [142, 90]] as const
  return (
    <g>
      {sitios.map(([x, y], i) => (
        <motion.path key={i} d="M0-9 2.6-2.6 9 0 2.6 2.6 0 9-2.6 2.6-9 0-2.6-2.6Z" fill={i % 2 ? AZUL_CLARO : AMARILLO} transform={`translate(${x} ${y})`}
          initial={{ opacity: 0, scale: 0 }} animate={{ opacity: [0, 1, 0], scale: [0, 1.2, 0.4], rotate: [0, 60, 120] }} transition={{ duration: 0.9, delay: i * 0.08 }} style={desde} />
      ))}
    </g>
  )
}

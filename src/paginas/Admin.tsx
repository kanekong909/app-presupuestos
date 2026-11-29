// ADMINISTRAR (solo admin) — usuarios, actividad (quién hizo qué) y ajustes del cálculo.
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { Activity, ArrowRight, BookA, Bookmark, Warehouse, ClipboardCheck, Package, Plus, ScrollText, Settings2, ShieldCheck, StickyNote, Users, Wrench } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { Confirmar } from '../componentes/Confirmar'
import { api, ErrorApi, type Correccion, type Evento, type Usuario } from '../lib/api'
import { ACCIONES, fecha } from '../lib/formato'
import { useSesion } from '../lib/sesion'
import { FilaProveedores } from './admin/Proveedores'
import { Notas } from './admin/Notas'
import { Productos } from './admin/Productos'
import { Reglas } from './admin/Reglas'
import { Servicios } from './admin/Servicios'
import { TrabajosTipo } from './admin/TrabajosTipo'
import { Almacen } from './admin/Almacen'
import { Sinonimos } from './admin/Sinonimos'

type Pestana = 'usuarios' | 'servicios' | 'productos' | 'almacen' | 'sinonimos' | 'reglas' | 'trabajos' | 'notas' | 'actividad' | 'correcciones' | 'ajustes'
const PESTANAS = [['usuarios', 'Usuarios', Users], ['servicios', 'Servicios', Wrench], ['productos', 'Productos', Package], ['almacen', 'Almacén', Warehouse], ['sinonimos', 'Sinónimos', BookA], ['reglas', 'Reglas', ScrollText], ['trabajos', 'Compuestos', Bookmark], ['notas', 'Notas', StickyNote], ['correcciones', 'Correcciones', ClipboardCheck], ['actividad', 'Actividad', Activity], ['ajustes', 'Ajustes', Settings2]] as const
const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')

export function Admin() {
  const [pestana, setPestana] = useState<Pestana>('usuarios')
  return (
    <div>
      <Etiqueta>Solo administradores</Etiqueta>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Administrar</h1>
      <div className="sticky top-[3.9rem] z-20 -mx-4 mt-5 overflow-x-auto bg-gris-50/90 px-4 py-2 backdrop-blur [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:bg-transparent sm:px-0 sm:backdrop-blur-none lg:top-3 [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-1 rounded-2xl border border-gris-100 bg-white p-1.5 shadow-sm sm:w-auto sm:flex-wrap">
          {PESTANAS.map(([k, t, Icono]) => (
            <button key={k} onClick={(e) => { setPestana(k); e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }} className={clsx('relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors', pestana === k ? 'text-azul-700' : 'text-gris-500 hover:bg-gris-50 hover:text-tinta')}>
              {pestana === k && <motion.span layoutId="pestana-admin" className="absolute inset-0 rounded-xl bg-azul-50 ring-1 ring-azul-100" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
              <Icono className="relative size-4" /><span className="relative">{t}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 min-w-0">
        {pestana === 'usuarios' && <Usuarios />}
        {pestana === 'servicios' && <Servicios />}
        {pestana === 'productos' && <Productos />}
        {pestana === 'almacen' && <Almacen />}
        {pestana === 'sinonimos' && <Sinonimos />}
        {pestana === 'reglas' && <Reglas />}
        {pestana === 'trabajos' && <TrabajosTipo />}
        {pestana === 'notas' && <Notas />}
        {pestana === 'actividad' && <Actividad />}
        {pestana === 'correcciones' && <Correcciones />}
        {pestana === 'ajustes' && <Ajustes />}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ usuarios

function Usuarios() {
  const { usuario: yo } = useSesion()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['usuarios'], queryFn: () => api<{ usuarios: Usuario[] }>('usuarios') })
  const cambiar = useMutation({
    mutationFn: ({ id, cambios }: { id: number; cambios: Record<string, unknown> }) => api('usuarios/' + id, { metodo: 'PATCH', cuerpo: cambios }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); toast.success('Guardado') },
    onError: (e) => toast.error(mensaje(e)),
  })
  const [nuevo, setNuevo] = useState(false)

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Tarjeta className="overflow-hidden">
        {q.isLoading && <Cargando />}
        {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
        <ul className="divide-y divide-gris-100">
          {q.data?.usuarios.map((u) => (
            <li key={u.id} className={clsx('flex flex-wrap items-center gap-x-3 gap-y-3 px-4 py-4 sm:px-5', !u.activo && 'opacity-60')}>
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-azul-500 to-azul-700 text-sm font-bold text-white">{u.nombre.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 font-semibold">{u.nombre}{u.rol === 'admin' && <ShieldCheck className="size-4 text-azul-500" aria-label="Administrador" />}{!u.activo && <span className="rounded-full bg-gris-100 px-2 py-0.5 text-xs text-gris-500">Desactivado</span>}</div>
                <div className="text-xs text-gris-500 [overflow-wrap:anywhere]">{u.usuario}{u.email ? ' · ' + u.email : ''}</div>
                <div className="text-xs text-gris-400">{u.ultimo_acceso ? 'Entró ' + fecha(u.ultimo_acceso) : 'Aún no ha entrado'}</div>
              </div>
              {/* En el móvil el rol y el botón van debajo, alineados con el nombre */}
              <div className="flex w-full items-center justify-between gap-2 pl-[3.25rem] sm:w-auto sm:pl-0">
                <select value={u.rol} disabled={u.id === yo?.id} onChange={(e) => cambiar.mutate({ id: u.id, cambios: { rol: e.target.value } })} aria-label={'Rol de ' + u.nombre}
                  className="rounded-lg border border-gris-200 bg-white px-2.5 py-1.5 text-sm disabled:opacity-50"><option value="tecnico">Técnico</option><option value="admin">Admin</option></select>
                {u.id !== yo?.id && <Boton variante="suave" className="!px-3 !py-1.5 text-sm" onClick={() => cambiar.mutate({ id: u.id, cambios: { activo: !u.activo } })}>{u.activo ? 'Desactivar' : 'Activar'}</Boton>}
              </div>
            </li>
          ))}
        </ul>
      </Tarjeta>

      <div>
        {!nuevo ? <Boton icono={<Plus className="size-4" />} onClick={() => setNuevo(true)} className="w-full">Nuevo usuario</Boton> : <FormUsuario alTerminar={() => { setNuevo(false); qc.invalidateQueries({ queryKey: ['usuarios'] }) }} />}
        <p className="mt-3 text-xs text-gris-500">Si alguien olvida su contraseña, desactiva y crea de nuevo, o cámbiala desde la API (<code>PATCH /usuarios/id</code>). Al desactivar a alguien se cierran sus sesiones.</p>
      </div>
    </div>
  )
}

function FormUsuario({ alTerminar }: { alTerminar: () => void }) {
  const [d, setD] = useState({ usuario: '', nombre: '', email: '', clave: '', rol: 'tecnico' })
  const [error, setError] = useState('')
  const crear = useMutation({
    mutationFn: () => api('usuarios', { metodo: 'POST', cuerpo: d }),
    onSuccess: () => { toast.success('Usuario creado'); alTerminar() },
    onError: (e) => setError(mensaje(e)),
  })
  const campo = (k: keyof typeof d, etiqueta: string, extra: Record<string, string> = {}) => (
    <label className="block text-xs font-semibold text-gris-600">{etiqueta}
      <input className={entradaClase + ' mt-1 !py-2'} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} {...extra} />
    </label>
  )
  return (
    <Tarjeta className="p-5">
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); setError(''); crear.mutate() }}>
        {campo('nombre', 'Nombre completo')}
        {campo('usuario', 'Usuario', { autoCapitalize: 'none' })}
        {campo('email', 'Email (opcional)', { type: 'email' })}
        {campo('clave', 'Contraseña (mínimo 8)', { type: 'password', autoComplete: 'new-password' })}
        <label className="block text-xs font-semibold text-gris-600">Rol
          <select className={entradaClase + ' mt-1 !py-2'} value={d.rol} onChange={(e) => setD({ ...d, rol: e.target.value })}><option value="tecnico">Técnico</option><option value="admin">Administrador</option></select>
        </label>
        {error && <Aviso>{error}</Aviso>}
        <Boton type="submit" cargando={crear.isPending} className="w-full">Crear usuario</Boton>
      </form>
    </Tarjeta>
  )
}

// ------------------------------------------------------------------ actividad

function Actividad() {
  const [accion, setAccion] = useState('')
  const q = useQuery({ queryKey: ['eventos', accion], queryFn: () => api<{ eventos: Evento[] }>('eventos?limite=150' + (accion ? '&accion=' + accion : '')) })
  return (
    <div>
      <label className="sr-only" htmlFor="accion">Filtrar</label>
      <select id="accion" value={accion} onChange={(e) => setAccion(e.target.value)} className="rounded-xl border border-gris-200 bg-white px-3 py-2 text-sm font-semibold">
        <option value="">Toda la actividad</option>
        {Object.entries(ACCIONES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
      <Tarjeta className="mt-4 overflow-hidden">
        {q.isLoading && <Cargando />}
        {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
        {q.data?.eventos.length === 0 && <p className="p-8 text-center text-sm text-gris-500">No hay actividad con ese filtro.</p>}
        <ul className="divide-y divide-gris-100">
          {q.data?.eventos.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 py-3 text-sm">
              <span className="w-28 shrink-0 text-xs text-gris-400">{fecha(e.created_at)}</span>
              <span className="font-semibold">{e.usuario ?? 'sistema'}</span>
              <span className={e.accion === 'login_fallido' ? 'text-rojo' : 'text-gris-600'}>{ACCIONES[e.accion] ?? e.accion}</span>
              {e.entidad === 'presupuesto' && e.entidad_id && <Link to={'/presupuestos/' + e.entidad_id} className="font-semibold text-azul-600 hover:underline">presupuesto {e.entidad_id}</Link>}
              {e.detalle && <span className="truncate text-xs text-gris-400">{Object.entries(e.detalle).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')}</span>}
            </li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  )
}

// ------------------------------------------------------------------ ajustes

const AJUSTES: Record<string, { texto: string; ayuda: string; editable: boolean }> = {
  margen_producto: { texto: 'Margen sobre el material', ayuda: '0.30 = 30 % sobre el coste del proveedor', editable: true },
  iva_general: { texto: 'IVA general', ayuda: '0.21 = 21 %', editable: true },
  confianza_automatica: { texto: 'Confianza para aceptar sola', ayuda: 'De 0 a 100. Por encima, la línea sale como «correcta»', editable: true },
  confianza_revision: { texto: 'Confianza mínima para proponer', ayuda: 'Entre este valor y el anterior, la línea sale «por revisar»; por debajo, «no encontrada»', editable: true },
  marcas_preferidas_ele: { texto: 'Marcas preferidas en electricidad', ayuda: 'Separadas por comas (Schneider, Resi9…). En el material eléctrico suben en la búsqueda y la IA las elige antes, aunque sean de otro proveedor', editable: true },
  pago_anticipo: { texto: 'Anticipo de la forma de pago predeterminada (%)', ayuda: '60 = 60 % al iniciar los trabajos y el 40 % restante al terminar. Es la que llevan los presupuestos si no se elige otra', editable: true },
  pago_nota: { texto: 'Texto de la forma de pago', ayuda: 'Sale en el PDF debajo de los pagos', editable: true },
  banco_titular: { texto: 'Titular de la cuenta', ayuda: 'Sale en el PDF como «Datos bancarios»', editable: true },
  banco_iban: { texto: 'IBAN', ayuda: 'La cuenta a la que se paga. Vacío = no sale en el PDF', editable: true },
  version_motor: { texto: 'Versión del motor', ayuda: 'Solo informativo', editable: false },
}

/** Ajustes que son una lista ordenada de proveedores (se eligen varios, no uno). */
const LISTAS_PROVEEDORES: Record<string, { titulo: string; ayuda: string }> = {
  proveedor_producto: { titulo: 'Proveedores preferidos de material', ayuda: 'La IA elige primero entre los de arriba; los demás quedan de respaldo. Si Novelec no está en ninguna lista, no se consulta su web.' },
  proveedor_fotovoltaica: { titulo: 'Proveedores preferidos en fotovoltaica', ayuda: 'Para módulos, baterías e inversores. Si lo dejas vacío, se usa la lista de arriba.' },
}

function Ajustes() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['ajustes'], queryFn: () => api<{ ajustes: Record<string, string> }>('configuracion') })
  return (
    <Tarjeta className="divide-y divide-gris-100">
      {q.isLoading && <Cargando />}
      {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
      {q.data && Object.entries(q.data.ajustes).map(([clave, valor]) => (
        LISTAS_PROVEEDORES[clave]
          ? <FilaProveedores key={clave} clave={clave} valor={valor} titulo={LISTAS_PROVEEDORES[clave].titulo} ayuda={LISTAS_PROVEEDORES[clave].ayuda} alGuardar={() => qc.invalidateQueries({ queryKey: ['ajustes'] })} />
          : <FilaAjuste key={clave} clave={clave} valor={valor} alGuardar={() => qc.invalidateQueries({ queryKey: ['ajustes'] })} />
      ))}
      <p className="p-4 text-xs text-gris-500">Un cambio afecta a los presupuestos que se calculen desde ahora. Para los que ya existen, usa «Recalcular».</p>
    </Tarjeta>
  )
}

function FilaAjuste({ clave, valor, alGuardar }: { clave: string; valor: string; alGuardar: () => void }) {
  const info = AJUSTES[clave] ?? { texto: clave, ayuda: '', editable: true }
  const [v, setV] = useState(valor)
  const guardar = useMutation({
    mutationFn: () => api('configuracion/' + clave, { metodo: 'PUT', cuerpo: { valor: v } }),
    onSuccess: () => { toast.success('Ajuste guardado'); alGuardar() },
    onError: (e) => toast.error(mensaje(e)),
  })
  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-60"><div className="font-semibold">{info.texto}</div><div className="text-xs text-gris-500">{info.ayuda}</div></div>
      <input className={entradaClase + (clave === 'pago_nota' ? ' !w-full' : ['marcas_preferidas_ele', 'banco_titular', 'banco_iban'].includes(clave) ? ' !w-72' : ' !w-40') + ' !py-2'} value={v} disabled={!info.editable} onChange={(e) => setV(e.target.value)} aria-label={info.texto} />
      {info.editable && <Boton variante="secundario" className="!px-4 !py-2 text-sm" disabled={v === valor || (!v.trim() && !['pago_nota', 'banco_titular', 'banco_iban'].includes(clave))} cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Boton>}
    </div>
  )
}

// ------------------------------------------------------------------ correcciones (lo que ha cambiado la gente: el material para afinar la IA)

const TIPOS_CORRECCION: Record<string, string> = {
  interpretacion: 'Interpretación', linea_cantidad: 'Cantidad', linea_precio_unitario: 'Precio', linea_estado: 'Estado de línea', linea_elemento: 'Producto o servicio cambiado',
}

function Correcciones() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['correcciones'], queryFn: () => api<{ correcciones: Correccion[] }>('correcciones?limite=200') })
  const refrescar = () => qc.invalidateQueries({ queryKey: ['correcciones'] })
  const ignorar = useMutation({
    mutationFn: ({ id, valor }: { id: number; valor: boolean }) => api('correcciones/' + id, { metodo: 'PATCH', cuerpo: { ignorar: valor } }),
    onSuccess: refrescar, onError: (e) => toast.error(mensaje(e)),
  })
  const [confirmandoIgnorar, setConfirmandoIgnorar] = useState(false)
  const ignorarTodas = useMutation({
    mutationFn: () => api<{ ignoradas: number }>('correcciones/ignorar-todas', { metodo: 'POST' }),
    onSuccess: (r) => { toast.success(`${r.ignoradas} correcciones dejan de contar para aprender`); refrescar() }, onError: (e) => toast.error(mensaje(e)),
  })
  const texto = (v: Correccion['anterior']) => (v === null ? '—' : typeof v === 'string' ? v : [v.concepto, v.fuente].filter(Boolean).join(' · '))
  return (
    <div>
      <p className="mb-3 text-sm text-gris-500">Todo lo que se ha corregido a mano. Si algo se repite (siempre se cambia el mismo producto, se descarta el mismo servicio…), es lo que hay que enseñarle a la IA. Las marcadas como «no aprender» (por ejemplo, las hechas probando) no cuentan.</p>
      <div className="mb-3"><Boton variante="suave" className="!px-3 !py-1.5 text-xs" cargando={ignorarTodas.isPending} onClick={() => setConfirmandoIgnorar(true)}>Ignorar todas las actuales (empezar de cero)</Boton></div>
      <Confirmar abierto={confirmandoIgnorar} titulo="¿Empezar de cero?" textoConfirmar="Sí, ignorar todas" cargando={ignorarTodas.isPending}
        alCancelar={() => setConfirmandoIgnorar(false)} alConfirmar={() => { setConfirmandoIgnorar(false); ignorarTodas.mutate() }}>
        <p>Ninguna de las correcciones actuales contará para que la IA aprenda.</p>
        <p className="mt-2 font-semibold text-gris-600">Las correcciones nuevas sí contarán, y puedes volver a activar cualquiera marcando su casilla.</p>
      </Confirmar>
      <Tarjeta className="overflow-hidden">
        {q.isLoading && <Cargando />}
        {q.error && <div className="p-4"><Aviso>{mensaje(q.error)}</Aviso></div>}
        {q.data?.correcciones.length === 0 && <p className="p-8 text-center text-sm text-gris-500">Aún no se ha corregido nada.</p>}
        <ul className="divide-y divide-gris-100">
          {q.data?.correcciones.map((c) => {
            const lineaValor = c.tipo.startsWith('linea_') && c.tipo !== 'linea_elemento' && typeof c.anterior === 'object' && c.anterior
            return (
              <li key={c.id} className={clsx('px-5 py-3 text-sm', c.ignorar && 'opacity-50')}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gris-400">
                  <span>{fecha(c.created_at)}</span>
                  <span className="rounded-full bg-gris-100 px-2 py-0.5 font-semibold text-gris-600">{TIPOS_CORRECCION[c.tipo] ?? c.tipo}</span>
                  {c.presupuesto_id && <Link to={'/presupuestos/' + c.presupuesto_id} className="font-semibold text-azul-600 hover:underline">{c.numero ?? 'presupuesto ' + c.presupuesto_id}</Link>}
                  <label className="ml-auto flex items-center gap-1.5"><input type="checkbox" checked={c.ignorar} onChange={(e) => ignorar.mutate({ id: c.id, valor: e.target.checked })} /> No aprender de esta</label>
                </div>
                {c.tipo === 'interpretacion' ? (
                  <p className="mt-1">La IA entendió otra cosa. El técnico escribió: <strong>«{c.comentario}»</strong></p>
                ) : lineaValor ? (
                  <p className="mt-1"><span className="text-gris-500">{(c.anterior as { concepto?: string }).concepto}:</span> {(c.anterior as { valor?: string }).valor} <ArrowRight className="mx-1 inline size-3.5 text-gris-400" /> <strong>{String(c.nuevo)}</strong></p>
                ) : (
                  <p className="mt-1">{texto(c.anterior)} <ArrowRight className="mx-1 inline size-3.5 text-gris-400" /> <strong>{texto(c.nuevo)}</strong></p>
                )}
                {c.comentario && c.tipo !== 'interpretacion' && <p className="mt-0.5 text-xs italic text-gris-500">«{c.comentario}»</p>}
              </li>
            )
          })}
        </ul>
      </Tarjeta>
    </div>
  )
}

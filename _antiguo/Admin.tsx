// ADMINISTRAR (solo administradores) — las hojas del Google Sheet (sincronizar o subir el xlsx) y los usuarios.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, FileSpreadsheet, KeyRound, RefreshCw, ShieldCheck, Upload, UserPlus, UserX, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, apiFormulario, ErrorApi } from '../lib/api'
import { haceCuanto } from '../lib/formato'
import { useSesion } from '../lib/sesion'

interface UsuarioAdmin { usuario: string; nombre: string; rol: 'tecnico' | 'admin'; activo: boolean; ultimo_acceso: string | null; bloqueado: boolean }
interface ResultadoSync { guardado: boolean; filas: Record<string, number>; pestanas_vacias: string[]; errores: { codigo: string; donde: string; texto: string }[] }

export function Admin() {
  const { usuario } = useSesion()
  if (usuario?.rol !== 'admin') return <Aviso>Esta pantalla es solo para administradores.</Aviso>
  return (
    <div>
      <Etiqueta>Solo administradores</Etiqueta>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Administrar</h1>
      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Hojas />
        <Usuarios />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- hojas

function Hojas() {
  const cliente = useQueryClient()
  const q = useQuery({ queryKey: ['hojas'], queryFn: () => api<{ sincronizadas: string | null; filas: Record<string, number>; errores_de_codigos: number }>('admin/hojas') })
  const [resultado, setResultado] = useState<ResultadoSync | null>(null)
  const archivo = useRef<HTMLInputElement>(null)
  const sync = useMutation({
    mutationFn: (xlsx?: File) => {
      if (!xlsx) return api<ResultadoSync>('admin/hojas/sincronizar', { metodo: 'POST' })
      const f = new FormData()
      f.append('xlsx', xlsx)
      return apiFormulario<ResultadoSync>('admin/hojas/sincronizar', f)
    },
    onSuccess: (r) => {
      setResultado(r)
      r.guardado ? toast.success('Hojas sincronizadas: el cotizador ya usa las nuevas') : toast.warning('No se ha guardado: hay errores en las hojas')
      cliente.invalidateQueries({ queryKey: ['hojas'] })
      cliente.invalidateQueries({ queryKey: ['opciones'] })
    },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido sincronizar'),
  })
  const filas = resultado?.filas ?? q.data?.filas ?? {}
  return (
    <Tarjeta className="p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-verde-50 text-verde"><FileSpreadsheet className="size-5" /></span>
        <div>
          <h2 className="font-display text-lg font-bold">Hojas del Google Sheet</h2>
          <p className="text-sm text-gris-500">Cada vez que alguien cambie el Sheet (precios, reglas, recetas…), sincroniza para que el cotizador use lo nuevo.</p>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between rounded-xl bg-gris-50 px-4 py-3 text-sm">
        <span className="text-gris-500">Última copia</span>
        <b>{q.isLoading ? '…' : q.data?.sincronizadas ? haceCuanto(q.data.sincronizadas) : 'nunca'}</b>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Boton cargando={sync.isPending} icono={<RefreshCw className={clsx('size-4', sync.isPending && 'animate-spin')} />} onClick={() => sync.mutate(undefined)}>Sincronizar ahora</Boton>
        <Boton variante="secundario" disabled={sync.isPending} icono={<Upload className="size-4" />} onClick={() => archivo.current?.click()}>Subir xlsx</Boton>
        <input ref={archivo} type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) sync.mutate(f); e.target.value = '' }} />
      </div>

      <AnimatePresence>
        {resultado && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={clsx('mt-5 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold', resultado.guardado ? 'bg-verde-50 text-verde' : 'bg-rojo-50 text-rojo')}>
              {resultado.guardado ? <CheckCircle2 className="size-4" /> : <X className="size-4" />}
              {resultado.guardado ? 'Copia guardada: el cotizador ya usa las hojas nuevas.' : 'No se ha guardado: hay errores. Se sigue usando la copia anterior.'}
            </div>
            {resultado.errores.length > 0 && (
              <ul className="mt-3 max-h-48 overflow-auto rounded-xl border border-rojo/20 p-3 text-xs">
                {resultado.errores.map((e, i) => <li key={i} className="py-0.5"><b>{e.codigo}</b> en {e.donde}: {e.texto}</li>)}
              </ul>
            )}
            {resultado.pestanas_vacias.length > 0 && <p className="mt-3 text-xs text-amarillo-600">Pestañas vacías o que no existen: {resultado.pestanas_vacias.join(', ')}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      {Object.keys(filas).length > 0 && (
        <div className="mt-6">
          <Etiqueta>Filas por pestaña</Etiqueta>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            {Object.entries(filas).map(([k, v]) => <div key={k} className="flex justify-between gap-2 border-b border-gris-100 py-1"><span className="truncate text-gris-500">{k.replace(/_/g, ' ')}</span><span className="cifras font-semibold">{v}</span></div>)}
          </div>
        </div>
      )}
    </Tarjeta>
  )
}

// ---------------------------------------------------------------- usuarios

function Usuarios() {
  const { usuario: yo } = useSesion()
  const cliente = useQueryClient()
  const q = useQuery({ queryKey: ['usuarios'], queryFn: () => api<{ usuarios: UsuarioAdmin[] }>('admin/usuarios').then((r) => r.usuarios) })
  const [editando, setEditando] = useState<Partial<UsuarioAdmin> & { clave?: string; nuevo?: boolean } | null>(null)
  const [error, setError] = useState('')
  const recargar = () => cliente.invalidateQueries({ queryKey: ['usuarios'] })
  const guardar = useMutation({
    mutationFn: (u: { usuario: string; nombre: string; clave: string; rol: string }) => api('admin/usuarios', { metodo: 'POST', cuerpo: u }),
    onSuccess: () => { toast.success('Usuario guardado'); setEditando(null); recargar() },
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido guardar'),
  })
  const desactivar = useMutation({
    mutationFn: (u: string) => api(`admin/usuarios/${encodeURIComponent(u)}/desactivar`, { metodo: 'POST' }),
    onSuccess: () => { toast.success('Desactivado: ya no puede entrar'); recargar() },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido'),
  })
  function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!editando) return
    guardar.mutate({ usuario: editando.usuario ?? '', nombre: editando.nombre ?? '', clave: editando.clave ?? '', rol: editando.rol ?? 'tecnico' })
  }

  return (
    <Tarjeta className="p-5 sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-azul-50 text-azul-600"><ShieldCheck className="size-5" /></span>
          <div>
            <h2 className="font-display text-lg font-bold">Usuarios</h2>
            <p className="text-sm text-gris-500">Quién puede entrar en el cotizador.</p>
          </div>
        </div>
        <Boton variante="secundario" icono={<UserPlus className="size-4" />} onClick={() => { setError(''); setEditando({ nuevo: true, rol: 'tecnico' }) }} className="py-2">Nuevo</Boton>
      </div>

      <AnimatePresence>
        {editando && (
          <motion.form onSubmit={enviar} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-5 rounded-2xl border border-azul-200 bg-azul-50/40 p-4">
              <div className="mb-3 text-sm font-bold">{editando.nuevo ? 'Nuevo usuario' : `Cambiar a ${editando.nombre}`}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input className={entradaClase} placeholder="usuario (sin espacios)" value={editando.usuario ?? ''} disabled={!editando.nuevo} autoCapitalize="none" onChange={(e) => setEditando({ ...editando, usuario: e.target.value })} required />
                <input className={entradaClase} placeholder="Nombre" value={editando.nombre ?? ''} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
                <input className={entradaClase} type="password" placeholder={editando.nuevo ? 'Contraseña (mín. 8)' : 'Contraseña nueva (mín. 8)'} autoComplete="new-password" value={editando.clave ?? ''} onChange={(e) => setEditando({ ...editando, clave: e.target.value })} required />
                <div className="grid grid-cols-2 gap-2">
                  {(['tecnico', 'admin'] as const).map((r) => (
                    <button key={r} type="button" onClick={() => setEditando({ ...editando, rol: r })} className={clsx('rounded-xl border text-sm font-semibold transition', editando.rol === r ? 'border-azul-500 bg-azul-500 text-white' : 'border-gris-200 bg-white hover:border-azul-200')}>
                      {r === 'admin' ? 'Admin' : 'Técnico'}
                    </button>
                  ))}
                </div>
              </div>
              {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}
              <div className="mt-4 flex gap-2">
                <Boton type="submit" cargando={guardar.isPending}>Guardar</Boton>
                <Boton type="button" variante="suave" onClick={() => setEditando(null)}>Cancelar</Boton>
              </div>
              {!editando.nuevo && <p className="mt-3 text-xs text-gris-500">Al guardar se le cierran las sesiones abiertas y se le desbloquea si estaba bloqueado.</p>}
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {q.isLoading ? <Cargando /> : (
        <ul className="mt-5 divide-y divide-gris-100">
          {(q.data ?? []).map((u) => (
            <li key={u.usuario} className={clsx('flex items-center gap-3 py-3', !u.activo && 'opacity-50')}>
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-azul-500 to-azul-700 text-sm font-bold text-white">{u.nombre.slice(0, 2).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                  {u.nombre} <span className="font-normal text-gris-400">@{u.usuario}</span>
                  {u.rol === 'admin' && <span className="rounded-full bg-azul-50 px-2 py-0.5 text-[11px] font-bold text-azul-600">admin</span>}
                  {!u.activo && <span className="rounded-full bg-gris-100 px-2 py-0.5 text-[11px] font-bold text-gris-500">desactivado</span>}
                  {u.bloqueado && <span className="rounded-full bg-rojo-50 px-2 py-0.5 text-[11px] font-bold text-rojo">bloqueado</span>}
                </div>
                <div className="text-xs text-gris-500">{u.ultimo_acceso ? `Entró ${haceCuanto(u.ultimo_acceso)}` : 'No ha entrado'}</div>
              </div>
              <button onClick={() => { setError(''); setEditando({ ...u, clave: '' }) }} className="rounded-lg p-2 text-gris-400 transition hover:bg-azul-50 hover:text-azul-600" title={u.activo ? 'Cambiar contraseña, nombre o rol' : 'Volver a activar (con contraseña nueva)'}><KeyRound className="size-4" /></button>
              {u.activo && u.usuario !== yo?.usuario && (
                <button onClick={() => window.confirm(`¿Desactivar a ${u.nombre}? Ya no podrá entrar (no se borra nada).`) && desactivar.mutate(u.usuario)} className="rounded-lg p-2 text-gris-400 transition hover:bg-rojo-50 hover:text-rojo" title="Desactivar"><UserX className="size-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  )
}

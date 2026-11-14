// MI CUENTA — quién soy y cambiar mi contraseña.
import { LogOut } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Aviso, Boton, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { api, ErrorApi } from '../lib/api'
import { useSesion } from '../lib/sesion'

export function Cuenta() {
  const { usuario, salir } = useSesion()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repite, setRepite] = useState('')
  const [error, setError] = useState('')
  const cambiar = useMutation({
    mutationFn: () => api('auth/clave', { metodo: 'POST', cuerpo: { actual, nueva } }),
    onSuccess: () => { toast.success('Contraseña cambiada. Tus otras sesiones se han cerrado.'); setActual(''); setNueva(''); setRepite('') },
    onError: (e) => setError(e instanceof ErrorApi ? e.message : 'No se ha podido cambiar.'),
  })

  function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (nueva !== repite) return setError('Las contraseñas nuevas no coinciden.')
    cambiar.mutate()
  }

  return (
    <div className="mx-auto max-w-lg">
      <Etiqueta>Mi cuenta</Etiqueta>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">{usuario?.nombre}</h1>
      <p className="mt-1 text-sm text-gris-500">{usuario?.usuario}{usuario?.email ? ' · ' + usuario.email : ''} · {usuario?.rol === 'admin' ? 'Administrador' : 'Técnico'}</p>

      <Tarjeta className="mt-6 p-6">
        <h2 className="font-display text-lg font-bold">Cambiar contraseña</h2>
        <form onSubmit={enviar} className="mt-4 space-y-4">
          <label className="block text-sm font-semibold">Contraseña actual<input type="password" autoComplete="current-password" className={entradaClase + ' mt-1.5'} value={actual} onChange={(e) => setActual(e.target.value)} required /></label>
          <label className="block text-sm font-semibold">Contraseña nueva (mínimo 8)<input type="password" autoComplete="new-password" className={entradaClase + ' mt-1.5'} value={nueva} onChange={(e) => setNueva(e.target.value)} required minLength={8} /></label>
          <label className="block text-sm font-semibold">Repite la nueva<input type="password" autoComplete="new-password" className={entradaClase + ' mt-1.5'} value={repite} onChange={(e) => setRepite(e.target.value)} required /></label>
          {error && <Aviso>{error}</Aviso>}
          <Boton type="submit" cargando={cambiar.isPending} className="w-full">Cambiar contraseña</Boton>
        </form>
      </Tarjeta>
      <Boton variante="secundario" onClick={salir} icono={<LogOut className="size-4" />} className="mt-4 w-full">Cerrar sesión</Boton>
    </div>
  )
}

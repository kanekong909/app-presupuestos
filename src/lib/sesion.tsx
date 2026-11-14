// Quién ha entrado. Al abrir la app comprueba el token guardado (auth/yo); si caduca, vuelve al login.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, cuandoCaduque, guardarToken, leerToken, type Usuario } from './api'

interface Sesion {
  usuario: Usuario | null
  cargando: boolean
  entrar: (usuario: string, clave: string) => Promise<void>
  salir: () => Promise<void>
}

const Contexto = createContext<Sesion | null>(null)

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [cargando, setCargando] = useState(() => leerToken() !== null)

  useEffect(() => {
    cuandoCaduque(() => { guardarToken(null); setUsuario(null) })
    if (!leerToken()) return
    api<{ usuario: Usuario }>('auth/yo')
      .then((r) => setUsuario(r.usuario))
      .catch(() => guardarToken(null))
      .finally(() => setCargando(false))
  }, [])

  const entrar = useCallback(async (u: string, clave: string) => {
    const r = await api<{ token: string; usuario: Usuario }>('auth/login', { metodo: 'POST', cuerpo: { usuario: u, clave } })
    guardarToken(r.token)
    setUsuario(r.usuario)
  }, [])

  const salir = useCallback(async () => {
    try { await api('auth/logout', { metodo: 'POST' }) } catch { /* da igual: se borra igualmente */ }
    guardarToken(null)
    setUsuario(null)
  }, [])

  return <Contexto.Provider value={{ usuario, cargando, entrar, salir }}>{children}</Contexto.Provider>
}

export function useSesion(): Sesion {
  const s = useContext(Contexto)
  if (!s) throw new Error('useSesion fuera de ProveedorSesion')
  return s
}

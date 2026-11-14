import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import './index.css'
import { Marco } from './componentes/Marco'
import { Cargando } from './componentes/ui'
import { ProveedorSesion, useSesion } from './lib/sesion'
import { Admin } from './paginas/Admin'
import { Cuenta } from './paginas/Cuenta'
import { Documento } from './paginas/Documento'
import { Entrar } from './paginas/Entrar'
import { Nuevo } from './paginas/Nuevo'
import { PresupuestoPagina } from './paginas/PresupuestoPagina'
import { Presupuestos } from './paginas/Presupuestos'

const consultas = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

function App() {
  const { usuario, cargando } = useSesion()
  if (cargando) return <div className="plano grid h-full place-items-center"><Cargando texto="Entrando…" /></div>
  if (!usuario) return <Entrar />
  return (
    <Routes>
      <Route path="presupuestos/:id/documento" element={<Documento />} />
      <Route element={<Marco />}>
        <Route index element={<Nuevo />} />
        <Route path="presupuestos" element={<Presupuestos />} />
        <Route path="presupuestos/:id" element={<PresupuestoPagina />} />
        <Route path="cuenta" element={<Cuenta />} />
        <Route path="admin" element={usuario.rol === 'admin' ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={consultas}>
      <BrowserRouter>
        <ProveedorSesion>
          <App />
        </ProveedorSesion>
      </BrowserRouter>
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  </StrictMode>,
)

// La conexión con la API del cotizador (ver API.md). Guarda el token y lo manda en cada petición.

export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? 'https://api-presupuesto.climelectricos.com/api/'

const CLAVE_TOKEN = 'clim.token'

export function leerToken(): string | null {
  try { return localStorage.getItem(CLAVE_TOKEN) } catch { return null }
}
export function guardarToken(token: string | null) {
  try { token ? localStorage.setItem(CLAVE_TOKEN, token) : localStorage.removeItem(CLAVE_TOKEN) } catch { /* modo privado */ }
}

/** Un error de la API, con su mensaje para la persona y su tipo (sesion, datos, permiso…). */
export class ErrorApi extends Error {
  tipo: string
  status: number
  constructor(mensaje: string, tipo: string, status: number) {
    super(mensaje)
    this.tipo = tipo
    this.status = status
  }
}

/** Se llama cuando la sesión caduca (401): la app vuelve al login. */
let alCaducar: () => void = () => {}
export function cuandoCaduque(fn: () => void) { alCaducar = fn }

export async function api<T = Record<string, unknown>>(ruta: string, opciones: { metodo?: 'GET' | 'POST'; cuerpo?: unknown } = {}): Promise<T> {
  const token = leerToken()
  let r: Response
  try {
    r = await fetch(API_URL + ruta, {
      method: opciones.metodo ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
    })
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revisa internet e inténtalo otra vez.', 'red', 0)
  }
  let datos: { ok?: boolean; error?: string; tipo?: string } & Record<string, unknown>
  try {
    datos = await r.json()
  } catch {
    throw new ErrorApi('El servidor ha respondido algo raro. Inténtalo otra vez en un momento.', 'interno', r.status)
  }
  if (r.status === 401 && ruta !== 'auth/login') alCaducar()
  if (!datos.ok) throw new ErrorApi(datos.error ?? 'Algo ha fallado.', datos.tipo ?? 'interno', r.status)
  return datos as T
}

/** Para lo que no es JSON (la página HTML del presupuesto). */
export async function apiTexto(ruta: string): Promise<string> {
  const token = leerToken()
  const r = await fetch(API_URL + ruta, { headers: token ? { Authorization: 'Bearer ' + token } : {} })
  if (r.status === 401) alCaducar()
  if (!r.ok) {
    let msg = 'No se ha podido abrir.'
    try { msg = (await r.json()).error ?? msg } catch { /* no era JSON */ }
    throw new ErrorApi(msg, 'interno', r.status)
  }
  return r.text()
}

// ---------------------------------------------------------------- tipos (lo que devuelve la API)

export interface Usuario { usuario: string; nombre: string; rol: 'tecnico' | 'admin' }

export interface Resultado {
  siguiente: 'preguntas' | 'presupuesto'
  generado: boolean
  presupuesto_id: string | null
  presupuesto_id_cliente: string | null
  preguntas_id: string | null
  num_preguntas: number
  numero: string | null
  total: number | null
  cerrado: boolean
  cliente_listo: boolean
  url_interno: string | null
  url_cliente: string | null
  mensaje: string | null
}

export interface Trabajo {
  id: string
  tipo: 'presupuesto' | 'edicion'
  estado: 'pendiente' | 'procesando' | 'listo' | 'error'
  paso: string | null
  paso_texto: string
  progreso: number | null
  segundos: number
  tardando: boolean
  resumen: string | null
  total: number | null
  error: string | null
  resultado: Resultado | null
  creado_en: string | null
  terminado_en: string | null
}

export interface CampoFormulario {
  nombre: string
  tipo: 'numero' | 'texto' | 'texto_largo' | 'opciones'
  obligatorio?: boolean
  min?: number
  max?: number
  decimales?: boolean
  opciones?: string[]
  solo_si?: Record<string, string>
}

export interface Pregunta {
  n: string
  etiqueta: string
  tipo: 'numero' | 'texto' | 'si_no' | 'opciones' | 'modelo'
  obligatoria: boolean
  opciones: string[]
  ayuda: string | null
  producto: string | null
}

export interface Preguntas {
  id: string
  ronda: number
  encargo: string
  presupuesto_id: string | null
  lista: Pregunta[]
  extra: { n: string; etiqueta: string }
}

export interface LineaMO { codigo: string; nombre: string; cantidad: number | null; unidad: string; precio: number | null; importe?: number | null; estado: string; origen?: string; editado?: boolean }
export interface LineaMaterial {
  referencia: string; descripcion: string; partida?: string; proveedor?: string; marca?: string
  cantidad_total: number | null; precio_venta: number | null; importe: number | null; sugerido_clim?: boolean; origen?: string; editado?: boolean
}

export interface DatosPresupuesto {
  cerrado: boolean
  servicios: string[]
  mano_obra: LineaMO[]
  material: LineaMaterial[]
  suma_partidas: number
  suma_material: number
  base: number
  iva: number | null
  total: number
  tipo_iva: number
  pendientes: unknown[]
  avisos: unknown[]
  notas: unknown[]
  no_incluye: string[]
  resumen_encargo: string
  datos: Record<string, unknown>
}

export interface Presupuesto {
  id: string
  id_cliente: string | null
  url_interno: string | null
  url_cliente: string | null
  numero: string | null
  version: number | null
  registro_id: number | null
  estado: string | null
  origen: string | null
  linea: string | null
  pedido: string | null
  datos_formulario: Record<string, unknown>
  notas_cliente: { id: string; tipo: string; titulo: string; texto: string }[]
  edicion: { de: string; fecha: string; cambios: string[] } | null
  datos: DatosPresupuesto
  pendientes_detalle: { texto: string; tipo: 'dato' | 'precio' | 'otro'; campos: { campo: string; numero: boolean }[] }[]
}

export interface Edicion {
  id: string
  resumen: string
  servicios: { i: number; codigo: string; nombre: string; unidad: string; cantidad: number | null; precio: number | null; importe: number | null; estado: string }[]
  material: { i: number; referencia: string; descripcion: string; proveedor: string; sug: boolean; cantidad: number | null; precio: number | null; importe: number | null }[]
  notas: { id: string; tipo: string; titulo: string; texto: string }[]
  no_incluye: string[]
  tipo_iva: number | null
  tipos_nota: Record<string, string>
  totales: { mano_obra: number | null; material: number | null; base: number | null; iva: number | null; total: number | null }
}

export interface FilaRegistro {
  id: number
  numero: string | null
  version: number
  tipo_version: string
  tipo_version_texto: string
  fecha: string | null
  usuario: string | null
  usuario_nombre: string | null
  origen: string | null
  linea: string | null
  formato: string | null
  cliente_nombre: string | null
  cliente_nif: string | null
  cliente_telefono: string | null
  cliente_email: string | null
  cliente_direccion: string | null
  pedido: string | null
  resumen: string | null
  mano_obra: number | null
  material: number | null
  base: number | null
  iva: number | null
  total: number | null
  n_pendientes: number
  n_avisos: number
  n_preguntas: number
  n_versiones?: number
  n_incidencias?: number
  borrador: boolean
  estado: string
  estado_texto: string
  id_interno: string | null
  id_cliente: string | null
  url_interno: string | null
  url_cliente: string | null
}

export interface EventoRegistro { id: number; registro_id: number; version: number; fecha: string | null; usuario: string | null; usuario_nombre: string | null; tipo: string; tipo_texto: string; texto: string; automatico: boolean }

/** Mandar un formulario con archivo (subir el xlsx del Sheet). */
export async function apiFormulario<T = Record<string, unknown>>(ruta: string, datos: FormData): Promise<T> {
  const token = leerToken()
  const r = await fetch(API_URL + ruta, { method: 'POST', body: datos, headers: token ? { Authorization: 'Bearer ' + token } : {} })
  if (r.status === 401) alCaducar()
  const j = await r.json().catch(() => ({ ok: false, error: 'El servidor ha respondido algo raro.' }))
  if (!j.ok) throw new ErrorApi(j.error ?? 'Algo ha fallado.', j.tipo ?? 'interno', r.status)
  return j as T
}

/** Descargar un archivo de la API (CSV) con el token. */
export async function descargar(ruta: string, nombre: string) {
  const token = leerToken()
  const r = await fetch(API_URL + ruta, { headers: token ? { Authorization: 'Bearer ' + token } : {} })
  if (!r.ok) throw new ErrorApi('No se ha podido descargar.', 'interno', r.status)
  const url = URL.createObjectURL(await r.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export interface Opciones {
  proveedores: string[]
  lineas: Record<string, string>
  formularios: Record<string, { titulo: string; campos: CampoFormulario[] }>
  ejemplos: string[]
  texto: { min: number; max: number }
  pasos: Record<string, { texto: string; progreso: number }>
}

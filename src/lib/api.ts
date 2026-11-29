// La conexión con la API de presupuestos (ver API.md de la API). Guarda el token y lo manda en cada petición.

export const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? 'https://api-presupuesto.climelectricos.com/').replace(/\/?$/, '/')

const CLAVE_TOKEN = 'clim.token'

export function leerToken(): string | null {
  try { return localStorage.getItem(CLAVE_TOKEN) } catch { return null }
}
export function guardarToken(token: string | null) {
  try { if (token) localStorage.setItem(CLAVE_TOKEN, token); else localStorage.removeItem(CLAVE_TOKEN) } catch { /* modo privado */ }
}

/** Un error de la API, con su mensaje para la persona. */
export class ErrorApi extends Error {
  status: number
  constructor(mensaje: string, status: number) {
    super(mensaje)
    this.status = status
  }
}

/** Se llama cuando la sesión caduca (401): la app vuelve al login. */
let alCaducar: () => void = () => {}
export function cuandoCaduque(fn: () => void) { alCaducar = fn }

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export async function api<T = Record<string, unknown>>(ruta: string, opciones: { metodo?: Metodo; cuerpo?: unknown } = {}): Promise<T> {
  const token = leerToken()
  let r: Response
  try {
    r = await fetch(API_URL + ruta, {
      method: opciones.metodo ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
    })
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revisa internet e inténtalo otra vez.', 0)
  }
  let datos: { ok?: boolean; error?: string } & Record<string, unknown>
  try {
    datos = await r.json()
  } catch {
    throw new ErrorApi('El servidor ha respondido algo raro. Inténtalo otra vez en un momento.', r.status)
  }
  if (r.status === 401 && ruta !== 'auth/login') alCaducar()
  if (!datos.ok) throw new ErrorApi(datos.error ?? 'Algo ha fallado.', r.status)
  return datos as T
}

// ---------------------------------------------------------------- tipos (lo que devuelve la API)

export interface Usuario { id: number; usuario: string; nombre: string; email: string | null; rol: 'admin' | 'tecnico'; activo: boolean; ultimo_acceso: string | null }

export interface Requerimiento {
  id: number
  tipo: 'producto' | 'servicio'
  concepto: string
  cantidad: number | null
  unidad: string | null
  detalles: string
  sinonimos: string[]
  area?: string
  busqueda?: string
}

/** Algo que falta saber del pedido. Si trae «confirmar», el técnico debe confirmarlo o corregirlo antes de continuar. */
export interface DatoFaltante { campo: string; pregunta: string; confirmar?: string; corregir?: string; confirmar_texto?: string; /** Respuestas rápidas para contestar con un clic. */ opciones?: string[] }

export interface Interpretacion {
  finalidad: string
  grupo_principal: string
  grupos_relacionados: string[]
  requerimientos: Requerimiento[]
  datos_faltantes: DatoFaltante[]
  resumen: string
}

export type EstadoLinea = 'ACEPTADO' | 'REVISION' | 'DATO_PENDIENTE' | 'SERVICIO_NO_ENCONTRADO' | 'PRODUCTO_NO_ENCONTRADO' | 'DESCARTADO'
export type EstadoPresupuesto = 'BORRADOR' | 'REVISION' | 'CALCULADO' | 'ENVIADO' | 'ACEPTADO' | 'RECHAZADO'
export const ESTADOS_PRESUPUESTO: EstadoPresupuesto[] = ['BORRADOR', 'REVISION', 'CALCULADO', 'ENVIADO', 'ACEPTADO', 'RECHAZADO']

export interface Linea {
  id: number
  /** El nombre de la regla de la empresa que la IA aplicó al elegir esta línea (o «Usar siempre este (fijado)»). */
  regla?: string | null
  requerimiento_id: number | null
  referencia_id: number | null
  tipo: 'PRODUCTO' | 'SERVICIO'
  codigo: string | null
  concepto: string
  descripcion: string | null
  cantidad: number
  unidad: string | null
  coste: number | null
  margen: number | null
  precio_unitario: number
  importe: number
  fuente: string | null
  confianza: number | null
  aviso: string | null
  alternativas: Alternativa[]
  manual: boolean
  /** Una persona ha comprobado que es el producto o servicio que toca (sale en verde). */
  verificada?: boolean
  seccion?: string | null   // el trabajo al que pertenece («Cargador de coche»…): solo para ordenar por dentro
  /** La página del producto en la web del proveedor, si se conoce (Novelec). */
  ficha?: string | null
  imagen?: string | null
  /** La marca del producto (guardada o leída del nombre). */
  marca?: string | null
  /** Si es de nuestro ALMACÉN: cuánto queda en stock. */
  stock?: number | null
  grupo_id: number | null
  estado: EstadoLinea
}

/** Un aviso de la segunda revisión. lineas: ids de las líneas afectadas; buscar: qué buscar para añadirlo o cambiarlo. */
export interface AvisoRevision {
  id: string
  tipo: 'falta' | 'cantidad' | 'compatibilidad' | 'marca' | 'sobra' | 'otro'
  importancia: 'alta' | 'media' | 'baja'
  mensaje: string
  lineas: number[]
  buscar: string
  tipo_linea: 'PRODUCTO' | 'SERVICIO'
  estado: 'pendiente' | 'resuelto' | 'descartado'
}

/** Otra opción que el sistema propone para una línea (con el precio de venta de una unidad, para compararla con el de la línea). */
export interface Alternativa {
  fuente: 'producto' | 'servicio'
  id: number
  nombre: string
  codigo: string | null
  proveedor: string | null
  unidad: string | null
  imagen?: string | null
  precio_unitario: number
}

export interface ResumenPresupuesto {
  id: number
  numero: string | null
  cliente: string | null
  grupo_principal: string | null
  tipo_presupuesto: string | null
  estado: EstadoPresupuesto
  total: string | number
  created_at: string
}

export interface Presupuesto {
  id: number
  numero: string | null
  cliente: string | null
  telefono: string | null
  email: string | null
  notas?: NotaPresupuesto[]
  servicio_clim_id?: number | null
  /** Las reglas que se le pasaron a la IA al calcular (null = presupuesto anterior, que no lo guardó). */
  reglas_usadas?: { nombre: string; condicion: string; accion: string }[] | null
  servicio_clim_codigo?: string | null
  /** La segunda revisión del presupuesto completo (la IA busca lo que falta, sobra o no cuadra), o null si no se ha hecho. */
  revision?: { fecha: string; avisos: AvisoRevision[] } | null
  condiciones_pago?: { modalidad: string; plazos: { porcentaje: number; cuando: string; importe: number; texto: string }[]; nota: string | null; predeterminada?: boolean } | null
  /** La cuenta a la que se paga (Ajustes), para el PDF. */
  datos_bancarios?: { titular: string; iban: string } | null
  dni?: string | null
  calle?: string | null
  piso?: string | null
  codigo_postal?: string | null
  ciudad?: string | null
  provincia?: string | null
  entrada_original: string | null
  resumen_interpretado: string | null
  grupo_principal: string | null
  tipo_presupuesto: string | null
  estado: EstadoPresupuesto
  subtotal: number
  iva: number
  total: number
  created_at: string
  creado_por: string | null
  datos_pendientes: DatoFaltante[]
  /** Si está trabajando por detrás («interpretando», «calculando») y, si falló, por qué. */
  procesando?: string | null
  procesando_error?: string | null
  /** Por dónde va el cálculo por pasos («Buscando el material (8 de 24)…»). */
  procesando_paso?: string | null
  interpretacion: { confirmado: boolean; ediciones: number; datos: Interpretacion } | null
  lineas: Linea[]
  grupos: Grupo[]
}

/** Varias líneas que el cliente ve como una sola partida (el desglose se conserva dentro). */
export interface Grupo { id: number; titulo: string; descripcion: string; lineas: number[]; importe: number }

export interface Evento {
  id: number
  usuario: string | null
  accion: string
  entidad: string | null
  entidad_id: number | null
  detalle: Record<string, unknown> | null
  ip: string | null
  created_at: string
}

/** Un producto o servicio del catálogo (o de Novelec) que se puede elegir para una línea. */
export interface Candidato {
  fuente: 'producto' | 'servicio'
  id: number
  codigo: string | null
  nombre: string
  unidad: string | null
  precio: number
  proveedor: string | null
  /** «web»: sacado ahora de la web de Novelec; «catalogo»: ya estaba guardado. */
  origen?: 'web' | 'catalogo'
  imagen?: string | null
  /** Con IVA o sin IVA: lo que dice el precio. */
  iva_incluido?: boolean
  /** El día en que se guardó el precio («AAAA-MM-DD»). */
  precio_fecha?: string | null
  /** La marca (guardada o leída del nombre: «marca_deducida»). */
  marca?: string | null
  marca_deducida?: boolean
  /** En la búsqueda a mano: no tiene todas las palabras escritas (sale aparte, como «parecido»). */
  parecido?: boolean
  /** Solo los de nuestro ALMACÉN: cuánto hay en stock. */
  stock?: number | null
  descripcion?: string | null
}

/** Algo que un técnico ha corregido (lo que la IA hizo y lo que se dejó). */
export interface Correccion {
  id: number
  presupuesto_id: number | null
  numero: string | null
  tipo: 'interpretacion' | 'linea_cantidad' | 'linea_precio_unitario' | 'linea_estado' | 'linea_elemento' | string
  anterior: string | { concepto?: string; valor?: string; fuente?: string | null } | null
  nuevo: string | { concepto?: string; fuente?: string | null } | null
  comentario: string | null
  ignorar: boolean
  created_at: string
}

/** Un servicio de la base de servicios (la que usa el cálculo). */
export interface ServicioBase {
  id: number
  codigo: string
  linea: string
  area: string
  familia: string
  subarea: string
  nombre: string
  descripcion: string
  unidad: string
  precio_unitario: number
  importe_minimo: number
  modo_precio: string
  palabras_clave: string
  notas_ia: string
  /** Cuándo se subió y cuándo se tocó por última vez («AAAA-MM-DD HH:MM:SS»). */
  creado?: string | null
  modificado?: string | null
  lleva_material: boolean
  estado: 'ACTIVO' | 'INACTIVO'
}
export const LINEAS_SERVICIO: Record<string, string> = { ELE: 'Electricidad', VE: 'Vehículo eléctrico', FOT: 'Fotovoltaica', CLI: 'Climatización', DOM: 'Domótica', SEG: 'Seguridad', PCI: 'Incendios', ALT: 'Alta tensión', GEN: 'General' }
export const MODOS_PRECIO = ['FIJO', 'DESDE', 'BASE', 'BASE + VARIABLE', '€/H', '€/UD', '€/STRING', 'DESDE €/M', 'SOLO MATERIAL']

export interface SinonimoActivo { id: number; grupo: string | null; termino: string; concepto_canonico: string; activo: boolean }
export interface SinonimoSugerido { id: number; grupo: string | null; termino: string; concepto_canonico: string; motivo: string | null; created_at: string }
export const GRUPOS_SINONIMO = ['General', 'Electricidad', 'Climatización', 'Fotovoltaica', 'Vehículo eléctrico', 'Domótica', 'Seguridad']

export interface Proveedor { proveedor: string; productos: number; total: number; utiles: number; con_foto: number }
export interface ProductoCatalogo { id: number; proveedor: string; codigo: string; nombre: string; marca: string; precio: number; unidad: string; usable: boolean; motivo: string | null; imagen: string | null }

export interface Regla { id: number; codigo: string; nombre: string; grupo: string | null; condicion: string; accion: string; prioridad: number; activo: boolean }
export interface ConflictoRegla { regla_id: number; nombre: string; condicion: string; accion: string; tipo: 'contradiccion' | 'duplicada'; motivo: string }
export interface Fijado { id: number; concepto: string; tipo: 'producto' | 'servicio'; referencia_id: number; nombre: string; creado_por: string | null; created_at: string }

/** Una partida unificada guardada para reutilizarla. «importe» y los de las líneas son los precios de hoy. */
/** Un compuesto (antes «trabajo tipo»): receta de varios productos y/o servicios que se mete de una vez en un presupuesto. */
export interface TrabajoTipo {
  id: number
  titulo: string
  descripcion: string | null
  /** UNIFICADO = el cliente lo ve como una sola partida; DESGLOSADO = cada componente como una línea. */
  mostrar: 'UNIFICADO' | 'DESGLOSADO'
  /** Palabras para encontrarlo («aire acondicionado, split»). */
  palabras: string
  creado_por: string | null
  created_at: string
  importe: number
  /** Si los materiales que van juntos son de marcas distintas (no cuentan cables, tubos…), cuáles hay y cuál es la buena. */
  mezcla_marcas?: boolean
  marca_principal?: string | null
  marcas?: { marca: string | null; n: number }[]
  lineas: { id: number; proporcional: boolean; marca?: string | null; rompe_marca?: boolean; tipo: 'PRODUCTO' | 'SERVICIO'; concepto: string; cantidad: number; unidad: string | null; libre: boolean; precio_unitario: number | null; disponible: boolean; importe: number }[]
}

/** Una nota de la biblioteca (Admin › Notas). */
export interface Nota { id: number; titulo: string; texto: string; modo: 'auto' | 'manual'; areas: string[]; activa: boolean }
/** Una nota de un presupuesto: copia del texto, que se puede editar solo ahí. */
export interface NotaPresupuesto { id: number; nota_id: number | null; texto: string; origen: 'auto' | 'biblioteca' | 'libre' }


/** Un servicio completado de Servicios Clim (con diagnóstico, trabajo realizado y observaciones). */
export interface ServicioClimResumen { id: number; codigo: string; fecha: string | null; cliente: string; telefono: string; direccion: string; descripcion: string; diagnostico: string; presupuestos: { id: number; numero: string }[] }
export interface ServicioClimDetalle {
  id: number; codigo: string; fecha: string | null; descripcion: string; direccion: string
  cliente: { id: number; nombre: string; telefono: string; email: string; direccion: string; dni: string; calle: string; piso: string; codigo_postal: string; ciudad: string; provincia: string } | null
  visitas: { tecnico: string; fecha: string | null; diagnostico: string; trabajo: string; observaciones: string; evidencias: { tipo: 'foto' | 'video'; url: string | null }[] }[]
  presupuestos: { id: number; numero: string }[]
}

/** La ayuda para poner el código de un servicio nuevo (según la línea y el nombre). */
export interface SugerenciaServicio {
  prefijo: string
  sugerido: { codigo: string; segmento: string; origen: 'parecidos' | 'iniciales' } | null
  tipos: { segmento: string; total: number; ejemplo: string; siguiente: string }[]
  parecidos: { codigo: string; nombre: string }[]
  repetido: { codigo: string; nombre: string } | null
}

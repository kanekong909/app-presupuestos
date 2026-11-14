// Formatos en español: euros, fechas y textos de la API.

const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)

export const eur = (n: number | string | null | undefined) => {
  const v = n === null || n === undefined || n === '' ? NaN : Number(n)
  return Number.isNaN(v) ? '—' : euros.format(v)
}

export const cantidad = (n: number | null | undefined) => (n === null || n === undefined ? '—' : new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 }).format(n))

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** «2026-10-18 12:13:37» (hora del servidor) → «18 oct, 12:13». No se convierte de zona horaria: se enseña lo que dice la base. */
export function fecha(s: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s ?? '')
  if (!m) return s ?? ''
  return `${Number(m[3])} ${MESES[Number(m[2]) - 1]}, ${m[4]}:${m[5]}`
}

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/** «2026-10-18 12:13:37» → «18 de octubre de 2026» (para los documentos). */
export function fechaLarga(s: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '')
  return m ? `${Number(m[3])} de ${MESES_LARGOS[Number(m[2]) - 1]} de ${m[1]}` : (s ?? '')
}

export const ACCIONES: Record<string, string> = {
  login: 'Inició sesión',
  logout: 'Cerró sesión',
  login_fallido: 'Intento de acceso fallido',
  usuario_creado: 'Creó un usuario',
  usuario_modificado: 'Modificó un usuario',
  clave_cambiada: 'Cambió su contraseña',
  presupuesto_creado: 'Creó un presupuesto',
  interpretacion_editada: 'Editó la interpretación',
  presupuesto_confirmado: 'Confirmó un presupuesto',
  presupuesto_recalculado: 'Recalculó un presupuesto',
  estado_cambiado: 'Cambió el estado',
  linea_ajustada: 'Corrigió una línea',
  cliente_editado: 'Editó los datos del cliente',
  presupuesto_eliminado: 'Eliminó un presupuesto',
  linea_anadida: 'Añadió una línea a mano',
  partidas_unificadas: 'Unificó partidas',
  partida_unificada_editada: 'Editó una partida unificada',
  partidas_separadas: 'Separó una partida unificada',
  dato_confirmado: 'Confirmó un dato del pedido',
  nota_creada: 'Creó una nota en la biblioteca',
  nota_modificada: 'Modificó una nota de la biblioteca',
  nota_eliminada: 'Eliminó una nota de la biblioteca',
  nota_anadida: 'Añadió una nota a un presupuesto',
  trabajo_tipo_creado: 'Guardó un trabajo tipo',
  trabajo_tipo_modificado: 'Modificó un trabajo tipo',
  trabajo_tipo_eliminado: 'Eliminó un trabajo tipo',
  trabajo_tipo_anadido: 'Añadió un trabajo tipo a un presupuesto',
  borradores_eliminados: 'Eliminó todos los borradores',
  ajuste_cambiado: 'Cambió un ajuste',
  servicio_creado: 'Añadió un servicio',
  servicio_modificado: 'Modificó un servicio',
  servicio_eliminado: 'Eliminó un servicio',
  sinonimo_creado: 'Añadió un sinónimo',
  sinonimo_modificado: 'Modificó un sinónimo',
  sinonimo_eliminado: 'Eliminó un sinónimo',
  sinonimos_sugeridos: 'Pidió sugerencias de sinónimos a la IA',
}

/**
 * El nombre con el que se guarda el PDF: año completo, número y cliente, sin tildes ni espacios. PRE26-2000 + «Juan Pérez» → «PRE2026-2000_Juan_Perez».
 * Los presupuestos antiguos (PRES-2026-0273) conservan su número tal cual. En la hoja interna se añade «_INTERNO» para no confundirla con la del cliente.
 */
export function nombreArchivoPresupuesto(numero: string | null | undefined, cliente: string | null | undefined, interno = false): string {
  const m = /^PRE(\d{2})-(\d+)$/.exec(numero ?? '')
  const base = m ? `PRE20${m[1]}-${m[2]}` : (numero ?? '').replace(/[^A-Za-z0-9-]+/g, '_') || 'Presupuesto'
  const nombre = (cliente ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '')
  return [base, nombre, interno ? 'INTERNO' : ''].filter(Boolean).join('_')
}

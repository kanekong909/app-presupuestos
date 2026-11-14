// CAMPOS DEL CLIENTE — el formulario completo (nombre, DNI/NIE/NIF, teléfono, email y dirección) que se usa al crear un presupuesto y al corregirlo.
import type { ClienteBuscado } from './BuscadorCliente'
import { entradaClase } from './ui'

export interface DatosCliente {
  cliente: string; dni: string; telefono: string; email: string
  calle: string; piso: string; codigo_postal: string; ciudad: string; provincia: string
}

export const clienteVacio: DatosCliente = { cliente: '', dni: '', telefono: '', email: '', calle: '', piso: '', codigo_postal: '', ciudad: '', provincia: '' }

/** Lo que se rellena al elegir un cliente de Servicios Clim. */
export const desdeBuscado = (c: ClienteBuscado): DatosCliente => ({
  cliente: c.nombre, dni: c.dni ?? '', telefono: c.telefono, email: c.email,
  calle: c.calle ?? '', piso: c.piso ?? '', codigo_postal: c.codigo_postal ?? '', ciudad: c.ciudad ?? '', provincia: c.provincia ?? '',
})

/** Los datos de un presupuesto ya guardado, para editarlos. */
export const desdePresupuesto = (p: Partial<Record<keyof DatosCliente, string | null>>): DatosCliente =>
  Object.fromEntries(Object.keys(clienteVacio).map((k) => [k, p[k as keyof DatosCliente] ?? ''])) as unknown as DatosCliente

/** La dirección en una línea, para mostrarla: «Calle Mayor 5, 2º B · 28013 Madrid (Madrid)». */
export function direccionEnLinea(d: Partial<Record<keyof DatosCliente, string | null>>): string {
  const via = [d.calle, d.piso].filter(Boolean).join(', ')
  const lugar = [[d.codigo_postal, d.ciudad].filter(Boolean).join(' '), d.provincia && d.provincia.trim().toLowerCase() !== (d.ciudad ?? '').trim().toLowerCase() ? `(${d.provincia})` : ''].filter(Boolean).join(' ')
  return [via, lugar].filter(Boolean).join(' · ')
}

type Campo = [clave: keyof DatosCliente, etiqueta: string, ejemplo: string, ancho: string, tipo?: string]
const CAMPOS: Campo[] = [
  ['cliente', 'Nombre y apellidos o razón social', 'María García López', 'sm:col-span-4'],
  ['dni', 'DNI / NIE / NIF', '12345678Z', 'sm:col-span-2'],
  ['telefono', 'Teléfono', '600 123 456', 'sm:col-span-2', 'tel'],
  ['email', 'Correo electrónico', 'maria@ejemplo.com', 'sm:col-span-4', 'email'],
  ['calle', 'Calle y número', 'Calle Mayor, 5', 'sm:col-span-4'],
  ['piso', 'Piso / puerta', '2º B', 'sm:col-span-2'],
  ['codigo_postal', 'Código postal', '28013', 'sm:col-span-2'],
  ['ciudad', 'Población', 'Madrid', 'sm:col-span-2'],
  ['provincia', 'Provincia', 'Madrid', 'sm:col-span-2'],
]

export function CamposCliente({ d, poner, prefijo = 'cli' }: { d: DatosCliente; poner: (d: DatosCliente) => void; prefijo?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      {CAMPOS.map(([k, etiqueta, ejemplo, ancho, tipo]) => (
        <div key={k} className={'flex flex-col gap-1.5 ' + ancho}>
          <label htmlFor={`${prefijo}-${k}`} className="text-xs font-semibold text-gris-600">{etiqueta}</label>
          <input id={`${prefijo}-${k}`} type={tipo ?? 'text'} inputMode={tipo === 'tel' ? 'tel' : k === 'codigo_postal' ? 'numeric' : undefined} autoComplete="off"
            className={entradaClase + ' !py-2.5 text-sm'} placeholder={ejemplo} value={d[k]}
            onChange={(e) => {
              const v = e.target.value
              // Al escribir un código postal español completo y sin provincia, se pone la provincia sola
              if (k === 'codigo_postal') {
                const prov = PROVINCIAS[v.trim().slice(0, 2)]
                poner({ ...d, codigo_postal: v, provincia: /^\d{5}$/.test(v.trim()) && prov && (!d.provincia || Object.values(PROVINCIAS).includes(d.provincia)) ? prov : d.provincia })
              } else poner({ ...d, [k]: v })
            }} />
        </div>
      ))}
    </div>
  )
}

const PROVINCIAS: Record<string, string> = {
  '01': 'Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Illes Balears', '08': 'Barcelona', '09': 'Burgos', '10': 'Cáceres', '11': 'Cádiz', '12': 'Castellón',
  '13': 'Ciudad Real', '14': 'Córdoba', '15': 'A Coruña', '16': 'Cuenca', '17': 'Girona', '18': 'Granada', '19': 'Guadalajara', '20': 'Gipuzkoa', '21': 'Huelva', '22': 'Huesca', '23': 'Jaén', '24': 'León',
  '25': 'Lleida', '26': 'La Rioja', '27': 'Lugo', '28': 'Madrid', '29': 'Málaga', '30': 'Murcia', '31': 'Navarra', '32': 'Ourense', '33': 'Asturias', '34': 'Palencia', '35': 'Las Palmas', '36': 'Pontevedra',
  '37': 'Salamanca', '38': 'Santa Cruz de Tenerife', '39': 'Cantabria', '40': 'Segovia', '41': 'Sevilla', '42': 'Soria', '43': 'Tarragona', '44': 'Teruel', '45': 'Toledo', '46': 'Valencia', '47': 'Valladolid',
  '48': 'Bizkaia', '49': 'Zamora', '50': 'Zaragoza', '51': 'Ceuta', '52': 'Melilla',
}

// DOCUMENTO del presupuesto, listo para imprimir o guardar como PDF (A4):
//   · «Cliente»: lo que se le entrega — solo conceptos, cantidades y precios de venta. Nada de costes, proveedores ni avisos internos.
//   · «Interno»: la hoja de trabajo — costes, margen, proveedor y referencia, dudas y supuestos, y lo que falta por resolver.
import { clsx } from 'clsx'
import { direccionEnLinea } from '../componentes/CamposCliente'
import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Aviso, Boton, Cargando } from '../componentes/ui'
import { api, type Linea, type Presupuesto } from '../lib/api'
import { EMPRESA, VALIDEZ_DIAS } from '../lib/empresa'
import { cantidad, eur, fechaLarga, nombreArchivoPresupuesto } from '../lib/formato'

type Modo = 'cliente' | 'interno'
const CUENTAN = ['ACEPTADO', 'REVISION']
const SECCIONES = [['PRODUCTO', 'Material'], ['SERVICIO', 'Mano de obra']] as const
const unidad = (u: string | null) => (u ?? '').toLowerCase()
/** Un precio «desde» o «base» no es definitivo: en el documento del cliente se marca con un asterisco. */
const estimado = (l: Linea) => /Precio «desde»|Precio base/.test(l.aviso ?? '')

export function Documento() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const modo: Modo = params.get('modo') === 'interno' ? 'interno' : 'cliente'
  const q = useQuery({ queryKey: ['presupuesto', id], queryFn: () => api<{ presupuesto: Presupuesto }>('presupuestos/' + id) })
  const p = q.data?.presupuesto

  // El nombre del archivo PDF sale del título de la página
  useEffect(() => {
    if (!p) return
    const antes = document.title
    document.title = nombreArchivoPresupuesto(p.numero, p.cliente, modo === 'interno')   // p. ej. PRE2026-2000_Juan_Perez
    return () => { document.title = antes }
  }, [p, modo])

  if (q.isLoading) return <Cargando texto="Preparando el documento…" />
  if (q.error || !p) return <div className="mx-auto max-w-md p-6"><Aviso>{(q.error as Error)?.message ?? 'No se ha podido abrir.'}</Aviso></div>

  const confirmado = p.interpretacion?.confirmado ?? false
  const cuentan = p.lineas.filter((l) => CUENTAN.includes(l.estado))
  // Para el cliente, las partidas unificadas salen como UNA línea; en la hoja interna sale todo el desglose
  const sueltas = modo === 'cliente' ? cuentan.filter((l) => l.grupo_id === null) : cuentan
  const unificadas = modo === 'cliente' ? p.grupos.filter((g) => cuentan.some((l) => l.grupo_id === g.id)).sort((a, b) => b.id - a.id) : []   // la partida más nueva, arriba
  const sumaUnificadas = unificadas.reduce((s, g) => s + g.importe, 0)
  const sinPrecio = p.lineas.filter((l) => !CUENTAN.includes(l.estado) && l.estado !== 'DESCARTADO')
  const costeMaterial = cuentan.filter((l) => l.tipo === 'PRODUCTO' && l.coste !== null).reduce((s, l) => s + (l.coste ?? 0) * l.cantidad, 0)
  const ventaMaterial = cuentan.filter((l) => l.tipo === 'PRODUCTO' && l.coste !== null).reduce((s, l) => s + l.importe, 0)
  const hayEstimados = modo === 'cliente' && cuentan.some(estimado)
  const grupoDe = (l: Linea) => (l.grupo_id === null ? null : p.grupos.find((g) => g.id === l.grupo_id) ?? null)

  return (
    <div className="min-h-full bg-gris-100 pb-10 print:bg-white print:pb-0">
      {/* ---- barra (no sale al imprimir) ---- */}
      <div className="sticky top-0 z-20 border-b border-gris-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center gap-3 px-4 py-3">
          <Link to={'/presupuestos/' + p.id} className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 hover:text-azul-600"><ArrowLeft className="size-4" /> Volver</Link>
          <div className="mx-auto inline-flex rounded-xl bg-gris-100 p-1">
            {(['cliente', 'interno'] as const).map((m) => (
              <button key={m} onClick={() => setParams({ modo: m }, { replace: true })}
                className={clsx('rounded-lg px-4 py-1.5 text-sm font-semibold transition', modo === m ? 'bg-white text-azul-700 shadow-sm' : 'text-gris-500 hover:text-tinta')}>
                {m === 'cliente' ? 'Para el cliente' : 'Interno'}
              </button>
            ))}
          </div>
          <Boton icono={<Printer className="size-4" />} className="!px-4 !py-2 text-sm" onClick={() => window.print()} disabled={!confirmado}>Descargar PDF</Boton>
        </div>
        <p className="mx-auto max-w-[210mm] px-4 pb-2 text-xs text-gris-500">Se abre la ventana de impresión: elige <strong>«Guardar como PDF»</strong> como destino. Para que salga limpio, desactiva «Encabezados y pies de página». Se guardará como <strong>{nombreArchivoPresupuesto(p.numero, p.cliente, modo === 'interno')}.pdf</strong>.</p>
      </div>

      {!confirmado ? (
        <div className="mx-auto mt-8 max-w-md px-4"><Aviso tono="info">Este presupuesto todavía no está confirmado: primero hay que pulsar «Continuar» para calcularlo.</Aviso></div>
      ) : (
        <>
          {sinPrecio.length > 0 && (
            <div className="mx-auto mt-4 max-w-[210mm] px-4 print:hidden">
              <Aviso>
                {sinPrecio.length === 1 ? 'Hay 1 línea sin precio que NO sale en el documento' : `Hay ${sinPrecio.length} líneas sin precio que NO salen en el documento`}:{' '}
                {sinPrecio.map((l) => l.concepto).join('; ')}. Resuélvelas antes de enviarlo.
              </Aviso>
            </div>
          )}

          <article className="mx-auto mt-4 w-full max-w-[210mm] bg-white p-6 shadow-tarjeta sm:p-[14mm] print:mt-0 print:max-w-none print:p-0 print:shadow-none">
            {/* ---- cabecera ---- */}
            <header className="flex items-start justify-between gap-6 border-b-4 border-amarillo-400 pb-5">
              <div>
                <img src="/logo.png" alt={EMPRESA.nombre} className="h-14 w-auto" />
                <div className="mt-2 space-y-0.5 text-[11px] leading-snug text-gris-500">
                  <div>{EMPRESA.lema}</div>
                  {[EMPRESA.direccion, EMPRESA.telefono, EMPRESA.email, EMPRESA.web, EMPRESA.cif && 'CIF ' + EMPRESA.cif].filter(Boolean).length > 0 && (
                    <div>{[EMPRESA.direccion, EMPRESA.telefono, EMPRESA.email, EMPRESA.web, EMPRESA.cif && 'CIF ' + EMPRESA.cif].filter(Boolean).join(' · ')}</div>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-2xl font-extrabold tracking-tight text-azul-700">{modo === 'cliente' ? 'PRESUPUESTO' : 'HOJA INTERNA'}</div>
                <div className="mt-1 font-display text-lg font-bold">{p.numero}</div>
                <div className="text-xs text-gris-500">{fechaLarga(p.created_at)}</div>
                {modo === 'cliente'
                  ? <div className="text-xs text-gris-500">Válido durante {VALIDEZ_DIAS} días</div>
                  : <div className="mt-1 inline-block rounded bg-rojo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rojo">No entregar al cliente</div>}
              </div>
            </header>

            {/* ---- cliente ---- */}
            <section className="mt-5 grid gap-1 text-sm">
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-gris-400">Cliente</div>
              <div className="font-semibold">{p.cliente || 'Sin nombre'}</div>
              {p.dni && <div className="text-gris-600">DNI/NIF: {p.dni}</div>}
              {direccionEnLinea(p) && <div className="text-gris-600">{direccionEnLinea(p)}</div>}
              {(p.telefono || p.email) && <div className="text-gris-600">{[p.telefono, p.email].filter(Boolean).join(' · ')}</div>}
            </section>

            {modo === 'interno' && <Contexto p={p} />}

            {/* ---- partidas ---- */}
            {unificadas.length > 0 && (
              <section className="mt-6">
                <div className="flex items-baseline justify-between border-b-2 border-azul-500 pb-1.5">
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-azul-700">Trabajos</h2>
                  <span className="cifras text-sm font-bold text-azul-700">{eur(sumaUnificadas)}</span>
                </div>
                <div className="-mx-1 overflow-x-auto px-1 print:mx-0 print:overflow-visible print:px-0"><table className="w-full table-fixed text-[12.5px]">
                  <thead>
                    <tr className="text-left text-[10px] font-bold uppercase tracking-wide text-gris-400">
                      <th className="py-2 pr-2">Concepto</th>
                      <th className="w-[22%] py-2 text-right sm:w-[13%]">Cant.</th>
                      <th className="w-[30%] py-2 text-right sm:w-[15%]">Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unificadas.map((g) => (
                      <tr key={g.id} className="break-inside-avoid border-b border-gris-100 align-top">
                        <td className="py-2 pr-2">
                          <div className="font-medium leading-snug">{g.titulo}{cuentan.some((l) => l.grupo_id === g.id && estimado(l)) && <span className="text-amarillo-600"> *</span>}</div>
                          {g.descripcion && <div className="mt-0.5 text-[11px] leading-snug text-gris-500">{g.descripcion}</div>}
                        </td>
                        <td className="cifras py-2 text-right">1</td>
                        <td className="cifras py-2 text-right font-semibold">{eur(g.importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </section>
            )}

            {SECCIONES.map(([tipo, titulo]) => {
              // Como en la pantalla: lo añadido a mano arriba (lo más nuevo primero) y debajo lo calculado
              const deTipo = sueltas.filter((l) => l.tipo === tipo)
              const lineas = [...deTipo.filter((l) => l.requerimiento_id === null).sort((a, b) => b.id - a.id), ...deTipo.filter((l) => l.requerimiento_id !== null)]
              if (lineas.length === 0) return null
              const suma = lineas.reduce((s, l) => s + l.importe, 0)
              return (
                <section key={tipo} className="mt-6">
                  <div className="flex items-baseline justify-between border-b-2 border-azul-500 pb-1.5">
                    <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-azul-700">{titulo}</h2>
                    <span className="cifras text-sm font-bold text-azul-700">{eur(suma)}</span>
                  </div>
                  <div className="-mx-1 overflow-x-auto px-1 print:mx-0 print:overflow-visible print:px-0"><table className={clsx('w-full table-fixed text-[12.5px]', modo === 'interno' && 'min-w-[31rem] print:min-w-0')}>
                    <thead>
                      <tr className="text-left text-[10px] font-bold uppercase tracking-wide text-gris-400">
                        <th className="py-2 pr-2">Concepto</th>
                        <th className="w-[22%] py-2 text-right sm:w-[13%]">Cant.</th>
                        {modo === 'interno' && <><th className="w-[11%] py-2 text-right">Coste</th><th className="w-[8%] py-2 text-right">Mrg.</th></>}
                        <th className={clsx('w-[14%] py-2 text-right', modo === 'cliente' && 'hidden sm:table-cell print:table-cell')}>Precio</th>
                        <th className="w-[30%] py-2 text-right sm:w-[15%]">Importe</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineas.map((l) => <FilaDoc key={l.id} l={l} modo={modo} grupo={grupoDe(l)?.titulo ?? null} />)}
                    </tbody>
                  </table></div>
                </section>
              )
            })}

            {/* ---- totales ---- */}
            <section className="mt-6 flex justify-end break-inside-avoid">
              <div className="w-full max-w-[85mm]">
                {unificadas.length > 0 && <FilaTotal t="Trabajos" v={eur(sumaUnificadas)} />}
                {SECCIONES.map(([tipo, titulo]) => {
                  const s = sueltas.filter((l) => l.tipo === tipo).reduce((a, l) => a + l.importe, 0)
                  return s > 0 ? <FilaTotal key={tipo} t={titulo} v={eur(s)} /> : null
                })}
                <div className="my-2 border-t border-gris-200" />
                <FilaTotal t="Base imponible" v={eur(p.subtotal)} />
                <FilaTotal t="IVA (21 %)" v={eur(p.iva)} />
                <div className="mt-2 flex items-baseline justify-between rounded-lg bg-azul-700 px-4 py-3 text-white">
                  <span className="font-display text-sm font-bold uppercase tracking-wide">Total</span>
                  <span className="cifras font-display text-2xl font-extrabold">{eur(p.total)}</span>
                </div>
                {modo === 'interno' && (
                  <div className="mt-3 rounded-lg bg-gris-50 p-3 text-xs text-gris-600">
                    <div className="mb-1 font-bold uppercase tracking-wide text-gris-500">Control (solo interno)</div>
                    <FilaTotal t="Coste del material" v={eur(costeMaterial)} pequeno />
                    <FilaTotal t="Venta del material" v={eur(ventaMaterial)} pequeno />
                    <FilaTotal t="Margen sobre material" v={eur(ventaMaterial - costeMaterial)} pequeno />
                  </div>
                )}
              </div>
            </section>

            {/* ---- forma de pago ---- */}
            {(p.condiciones_pago || p.datos_bancarios) && (
              <section className="mt-6 break-inside-avoid">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-gris-400">Forma de pago</div>
                {p.condiciones_pago && <>
                <table className="w-full border-collapse text-sm">
                  <tbody>
                    {p.condiciones_pago.plazos.map((pl, i) => (
                      <tr key={i} className="border-b border-gris-100">
                        <td className="py-1.5 pr-3 font-semibold">{p.condiciones_pago!.plazos.length === 1 ? 'Pago único' : `${i + 1}.º pago`}</td>
                        <td className="py-1.5 pr-3 text-gris-600">{pl.texto}</td>
                        <td className="cifras py-1.5 pr-3 text-right text-gris-600">{String(pl.porcentaje).replace('.', ',')} %</td>
                        <td className="cifras py-1.5 text-right font-bold">{eur(pl.importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 text-[11px] text-gris-500">Importes con IVA incluido.{p.condiciones_pago.nota ? ' ' + p.condiciones_pago.nota : ''}</p>
                </>}
                {p.datos_bancarios && (
                  <div className="mt-2.5 rounded-md border border-gris-200 px-3 py-2 text-[13px] leading-snug">
                    <div><span className="font-bold">Datos bancarios:</span> {p.datos_bancarios.titular}</div>
                    <div><span className="font-bold">IBAN:</span> <span className="cifras tracking-wide">{p.datos_bancarios.iban}</span></div>
                  </div>
                )}
              </section>
            )}

            {/* ---- notas y condiciones ---- */}
            {p.notas && p.notas.length > 0 && (
              <section className="mt-6 break-inside-avoid">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-gris-400">Notas y condiciones</div>
                <ol className="list-decimal space-y-1 pl-5 text-[12px] leading-relaxed text-gris-600">
                  {p.notas.map((n) => <li key={n.id} className="whitespace-pre-line pl-1">{n.texto}</li>)}
                </ol>
              </section>
            )}

            {/* ---- notas ---- */}
            {modo === 'cliente' && (
              <footer className="mt-8 border-t border-gris-200 pt-4 text-[11px] leading-relaxed text-gris-500 break-inside-avoid">
                {hayEstimados && <p>* Precio estimado: puede variar según las condiciones reales del trabajo.</p>}
                <p>Precios en euros. La base imponible no incluye IVA, que se desglosa arriba. Presupuesto válido durante {VALIDEZ_DIAS} días desde su fecha.</p>
              </footer>
            )}
            {modo === 'interno' && sinPrecio.length > 0 && (
              <section className="mt-6 rounded-lg border border-rojo/30 bg-rojo-50 p-3 text-xs break-inside-avoid">
                <div className="mb-1 font-bold uppercase tracking-wide text-rojo">Sin resolver (no suman)</div>
                <ul className="space-y-1">{sinPrecio.map((l) => <li key={l.id}><strong>{l.concepto}</strong> — {l.aviso ?? l.estado}</li>)}</ul>
              </section>
            )}
          </article>
        </>
      )}
    </div>
  )
}

function FilaTotal({ t, v, pequeno }: { t: string; v: ReactNode; pequeno?: boolean }) {
  return <div className={clsx('flex items-baseline justify-between py-0.5', pequeno ? 'text-xs' : 'text-sm text-gris-600')}><span>{t}</span><span className="cifras font-semibold text-tinta">{v}</span></div>
}

function FilaDoc({ l, modo, grupo }: { l: Linea; modo: Modo; grupo: string | null }) {
  const interno = modo === 'interno'
  return (
    <tr className="break-inside-avoid border-b border-gris-100 align-top">
      <td className="py-2 pr-2">
        <div className="font-medium leading-snug">{l.concepto}{!interno && estimado(l) && <span className="text-amarillo-600"> *</span>}</div>
        {interno && (
          <div className="mt-0.5 space-y-0.5 text-[10.5px] leading-snug text-gris-500">
            {grupo && <div className="font-semibold text-verde">Unificada en: {grupo}</div>}
            <div>{[l.fuente, l.codigo].filter(Boolean).join(' · ')}{l.confianza !== null && l.confianza > 0 ? ` · coincidencia ${Math.round(l.confianza)} %` : ''}{l.estado === 'REVISION' ? ' · REVISAR' : ''}</div>
            {l.aviso && <div className="text-amarillo-600">{l.aviso}</div>}
          </div>
        )}
      </td>
      <td className="cifras py-2 text-right">{cantidad(l.cantidad)} <span className="text-gris-400">{unidad(l.unidad)}</span></td>
      {interno && <><td className="cifras py-2 text-right text-gris-500">{l.coste !== null ? eur(l.coste) : '—'}</td><td className="cifras py-2 text-right text-gris-500">{l.margen !== null ? Math.round(l.margen * 100) + ' %' : '—'}</td></>}
      <td className={clsx('cifras py-2 text-right', !interno && 'hidden sm:table-cell print:table-cell')}>{eur(l.precio_unitario)}</td>
      <td className="cifras py-2 text-right font-semibold">{eur(l.importe)}</td>
    </tr>
  )
}

/** Solo en la hoja interna: lo que pidió el cliente y lo que se interpretó. */
function Contexto({ p }: { p: Presupuesto }) {
  return (
    <section className="mt-5 grid gap-3 rounded-lg bg-gris-50 p-3 text-xs leading-relaxed break-inside-avoid">
      <div><div className="text-[10px] font-bold uppercase tracking-[0.12em] text-gris-400">Pedido original</div><p className="whitespace-pre-line">{p.entrada_original}</p></div>
      <div><div className="text-[10px] font-bold uppercase tracking-[0.12em] text-gris-400">Interpretación</div><p>{p.resumen_interpretado}</p></div>
      {p.datos_pendientes.length > 0 && (
        <div><div className="text-[10px] font-bold uppercase tracking-[0.12em] text-amarillo-600">Quedó por confirmar</div><ul className="list-disc pl-4">{p.datos_pendientes.map((d, i) => <li key={i}>{d.pregunta}</li>)}</ul></div>
      )}
    </section>
  )
}

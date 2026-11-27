// UN PRESUPUESTO — primero se confirma lo que ha entendido la IA (borrador); después se revisan y corrigen las líneas.
import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, ArrowLeftRight, ClipboardCheck, ClipboardCopy, ClipboardList, ScrollText, Check, CheckCircle2, ChevronDown, FileText, Bookmark, Layers, HelpCircle, Package, Pencil, Pin, Plus, PlusCircle, RefreshCw, Repeat2, Search, Trash2, Undo2, Wrench, X } from 'lucide-react'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, entradaClase } from '../componentes/ui'
import { BorrarConfirmando } from '../componentes/Borrar'
import { CamposCliente, clienteVacio, desdeBuscado, desdePresupuesto, direccionEnLinea, type DatosCliente as DatosClienteForm } from '../componentes/CamposCliente'
import { CondicionesPago, problemaPago, type CondicionesPagoDatos } from '../componentes/CondicionesPago'
import { BuscadorCliente } from '../componentes/BuscadorCliente'
import { Confirmar } from '../componentes/Confirmar'
import { Foto } from '../componentes/Foto'
import { Dictado } from '../componentes/Dictado'
import { FormServicio } from './admin/Servicios'
import { useSesion } from '../lib/sesion'
import { EstadoLineaChip, EstadoPresupuestoChip, Trabajando, nombreEstadoPresupuesto } from '../componentes/estados'
import { NumeroAnimado } from '../componentes/NumeroAnimado'
import { api, ErrorApi, ESTADOS_PRESUPUESTO, LINEAS_SERVICIO, type Alternativa, type Candidato, type Nota, type NotaPresupuesto, type Grupo, type Linea, type Presupuesto, type Proveedor, type TrabajoTipo, type Requerimiento, type ServicioBase } from '../lib/api'
import { cantidad, eur, fecha } from '../lib/formato'

export function PresupuestoPagina() {
  const { id } = useParams()
  const navegar = useNavigate()
  const { usuario } = useSesion()
  const clave = ['presupuesto', id]
  const qc = useQueryClient()
  const q = useQuery({ queryKey: clave, queryFn: () => api<{ presupuesto: Presupuesto }>('presupuestos/' + id) })

  const [trabajando, setTrabajando] = useState<string[] | null>(null)
  const alResponder = (r: { presupuesto: Presupuesto }) => {
    qc.setQueryData(clave, r)
    qc.invalidateQueries({ queryKey: ['presupuestos'] })
  }
  const alFallar = (e: unknown) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido hacer.')
  const accion = (ruta: string, cuerpo?: unknown, metodo: 'POST' | 'PATCH' = 'POST') => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/${ruta}`, { metodo, cuerpo })

  const editar = useMutation({ mutationFn: (cambio: string) => accion('editar', { cambio }), onSuccess: (r) => { alResponder(r); toast.success('Interpretación actualizada') }, onError: alFallar, onSettled: () => setTrabajando(null) })
  const [quitando, setQuitando] = useState<{ id: number | string; concepto: string; tipo: string } | null>(null)
  const [repetirTipo, setRepetirTipo] = useState<{ trabajoId: number; cantidad: number; mensaje: string } | null>(null)
  const quitarReq = useMutation({
    mutationFn: (rid: number | string) => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/requerimientos/${rid}`, { metodo: 'DELETE' }),
    onSuccess: (r) => { alResponder(r); setQuitando(null); toast.success('Quitado de la lista') },
    onError: alFallar,
  })
  const confirmar = useMutation({ mutationFn: () => accion('confirmar'), onSuccess: (r) => { alResponder(r); toast.success('Presupuesto calculado') }, onError: alFallar, onSettled: () => setTrabajando(null) })
  const recalcular = useMutation({ mutationFn: () => accion('recalcular'), onSuccess: (r) => { alResponder(r); toast.success('Presupuesto recalculado') }, onError: alFallar, onSettled: () => setTrabajando(null) })
  const estado = useMutation({ mutationFn: (e: string) => accion('estado', { estado: e }), onSuccess: alResponder, onError: alFallar })
  const eliminar = useMutation({
    mutationFn: () => api('presupuestos/' + id, { metodo: 'DELETE' }),
    onSuccess: () => { qc.removeQueries({ queryKey: clave }); qc.invalidateQueries({ queryKey: ['presupuestos'] }); toast.success('Presupuesto eliminado'); navegar('/presupuestos') },
    onError: alFallar,
  })
  const linea = useMutation({
    mutationFn: ({ lineaId, cambios }: { lineaId: number; cambios: Record<string, unknown> }) => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/lineas/${lineaId}`, { metodo: 'PATCH', cuerpo: cambios }),
    onSuccess: alResponder,
    onError: alFallar,
  })
  const confirmarDato = useMutation({
    mutationFn: (clave: string) => accion('confirmar-dato', { clave }),
    onSuccess: (r) => { alResponder(r); toast.success('Confirmado') },
    onError: alFallar,
  })
  // Unificar partidas: se marcan varias y se convierten en una sola para el cliente
  const [seleccion, setSeleccion] = useState<number[] | null>(null)
  const [unificando, setUnificando] = useState(false)
  const [eligiendoTipo, setEligiendoTipo] = useState(false)
  const guardarTipo = useMutation({
    mutationFn: (gid: number) => api(`presupuestos/${id}/grupos/${gid}/guardar-tipo`, { metodo: 'POST' }),
    onSuccess: () => toast.success('Guardado como compuesto (Admin › Compuestos)'),
    onError: alFallar,
  })
  const aplicarTipo = useMutation({
    mutationFn: ({ trabajoId, repetir, cantidad = 1 }: { trabajoId: number; repetir?: boolean; cantidad?: number }) => api<{ presupuesto: Presupuesto; omitidas: string[] }>(`presupuestos/${id}/trabajo-tipo`, { metodo: 'POST', cuerpo: { trabajo_id: trabajoId, repetir: !!repetir, cantidad } }),
    onSuccess: (r) => { alResponder(r); setEligiendoTipo(false); setAnadiendo(null); toast.success(r.omitidas.length ? `Añadido, pero se omitió lo que ya no está en el catálogo: ${r.omitidas.join('; ')}` : 'Compuesto añadido') },
    onError: (e, v) => {
      // ya hay una partida igual: se pregunta antes de duplicarla
      if (e instanceof ErrorApi && e.status === 409 && e.message.startsWith('Ya hay una partida')) setRepetirTipo({ trabajoId: v.trabajoId, cantidad: v.cantidad ?? 1, mensaje: e.message })
      else alFallar(e)
    },
  })
  const editarGrupo = useMutation({
    mutationFn: ({ gid, cambios }: { gid: number; cambios: Record<string, unknown> }) => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/grupos/${gid}`, { metodo: 'PATCH', cuerpo: cambios }),
    onSuccess: (r) => { alResponder(r); toast.success('Partida actualizada') },
    onError: alFallar,
  })
  const separar = useMutation({
    mutationFn: (gid: number) => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/grupos/${gid}`, { metodo: 'DELETE' }),
    onSuccess: (r) => { alResponder(r); toast.success('Partidas separadas: cada línea vuelve a verse por separado') },
    onError: alFallar,
  })
  const eliminarGrupo = useMutation({
    mutationFn: (gid: number) => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/grupos/${gid}?eliminar=1`, { metodo: 'DELETE' }),
    onSuccess: (r) => { alResponder(r); toast.success('Partida eliminada') },
    onError: alFallar,
  })
  const [anadiendo, setAnadiendo] = useState<'PRODUCTO' | 'SERVICIO' | null>(null)
  const anadir = useMutation({
    mutationFn: (cuerpo: Record<string, unknown>) => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/lineas`, { metodo: 'POST', cuerpo }),
    onSuccess: (r) => { alResponder(r); setAnadiendo(null); toast.success('Línea añadida') },
    onError: alFallar,
  })
  const fijar = useMutation({
    mutationFn: (lineaId: number) => api(`presupuestos/${id}/lineas/${lineaId}/fijar`, { metodo: 'POST' }),
    onSuccess: () => toast.success('Fijado: para este concepto se usará siempre este (Admin › Reglas)'),
    onError: alFallar,
  })

  if (q.isLoading) return <Cargando texto="Abriendo el presupuesto…" />
  if (q.error || !q.data) return <div className="mx-auto max-w-md pt-10"><Aviso>{(q.error as Error)?.message ?? 'No se ha podido abrir.'}</Aviso><Link to="/presupuestos" className="mt-4 inline-block font-semibold text-azul-600">← Volver a presupuestos</Link></div>

  const p = q.data.presupuesto
  const confirmado = p.interpretacion?.confirmado ?? false
  const interp = p.interpretacion?.datos

  return (
    <div>
      <Trabajando visible={trabajando !== null} mensajes={trabajando ?? ['Trabajando…']} />
      <Confirmar abierto={quitando !== null} titulo={quitando?.tipo === 'servicio' ? '¿Quitar este servicio?' : '¿Quitar este material?'} icono={<Trash2 className="size-6" />} tono="peligro"
        textoConfirmar="Sí, quitar" cargando={quitarReq.isPending} alCancelar={() => setQuitando(null)} alConfirmar={() => quitando && quitarReq.mutate(quitando.id)}>
        <p>Se quita <strong>«{quitando?.concepto}»</strong> de lo entendido y no entrará en el presupuesto.</p>
        <p className="mt-2 text-gris-500">Si está mal pero sí hace falta, mejor pulsa «No es correcto» y explica qué es.</p>
      </Confirmar>
      <Confirmar abierto={repetirTipo !== null} titulo="Esta partida ya está en el presupuesto" icono={<Layers className="size-6" />}
        textoConfirmar="Sí, añadirla otra vez" cargando={aplicarTipo.isPending} alCancelar={() => setRepetirTipo(null)} alConfirmar={() => { if (repetirTipo) { aplicarTipo.mutate({ trabajoId: repetirTipo.trabajoId, cantidad: repetirTipo.cantidad, repetir: true }); setRepetirTipo(null) } }}>
        <p>{repetirTipo?.mensaje}</p>
        <p className="mt-2 text-gris-500">Si es a propósito (por ejemplo, dos cuadros), añádela. Si ha sido sin querer, pulsa Cancelar y no se añade nada.</p>
      </Confirmar>
      <div className="flex items-center justify-between">
        <Link to="/presupuestos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gris-500 hover:text-azul-600"><ArrowLeft className="size-4" /> Presupuestos</Link>
        <div className="flex items-center gap-1">
        <CopiarInforme id={p.id} />
        {(usuario?.rol === 'admin' || (p.estado !== 'ENVIADO' && p.estado !== 'ACEPTADO')) && (
          <BorrarConfirmando texto="Eliminar presupuesto" textoSeguro="¿Seguro? Eliminar" cargando={eliminar.isPending} alBorrar={() => eliminar.mutate()} />
        )}
        </div>
      </div>

      {/* ---- cabecera ---- */}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-extrabold tracking-tight">{p.numero}</h1>
            <EstadoPresupuestoChip estado={p.estado} />
          </div>
          <DatosCliente p={p} alGuardar={alResponder} />
          {p.servicio_clim_codigo && <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-azul-50 px-2.5 py-1 text-xs font-semibold text-azul-700"><ClipboardList className="size-3.5" /> Viene del servicio {p.servicio_clim_codigo} de Servicios Clim</div>}
        </div>
        {confirmado && (
          <div className="text-right">
            <Etiqueta>Total con IVA</Etiqueta>
            <div className="font-display text-4xl font-extrabold text-azul-700"><NumeroAnimado valor={p.total} /></div>
          </div>
        )}
      </div>

      {/* ---- lo que ha entendido la IA ---- */}
      <Tarjeta className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gris-100 bg-azul-50/60 px-5 py-3 sm:px-7">
          <Etiqueta className="text-azul-600">{confirmado ? 'Lo que se entendió' : 'He entendido lo siguiente'}</Etiqueta>
          {!confirmado && <NoEsCorrecto ocupado={editar.isPending} alEnviar={(t) => { setTrabajando(['Aplicando tu corrección…', 'Volviendo a interpretar…']); editar.mutate('La interpretación no es correcta. ' + t) }} />}
        </div>
        <div className="p-5 sm:p-7">
          <ResumenCorto texto={p.resumen_interpretado || 'Sin resumen.'} />

          {interp && interp.requerimientos.length > 0 && (
            <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
              {([['producto', 'Material', Package, 'text-azul-700', 'bg-azul-50', 'text-azul-500'], ['servicio', 'Servicios', Wrench, 'text-amarillo-600', 'bg-amarillo-100/60', 'text-amarillo-600']] as const).map(([tipo, titulo, Icono, tinta, fondo, icono]) => {
                const reqs = interp.requerimientos.filter((r) => r.tipo === tipo)
                if (reqs.length === 0) return null
                return (
                  <div key={tipo} className="overflow-hidden rounded-2xl border border-gris-200 bg-white">
                    <div className={clsx('flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wide', fondo, tinta)}>
                      <Icono className="size-4" /> {titulo}
                      <span className="ml-auto rounded-full bg-white/80 px-2 py-0.5 text-[11px] text-gris-600">{reqs.length}</span>
                    </div>
                    <ul className="divide-y divide-gris-100">
                      {reqs.map((r) => (
                        <li key={r.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                          <span className={clsx('mt-1.5 size-1.5 shrink-0 rounded-full bg-current', icono)} aria-hidden />
                          <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{r.concepto}</span>
                          {r.cantidad !== null && <span className="cifras shrink-0 whitespace-nowrap rounded-md bg-gris-100 px-2 py-0.5 text-xs font-bold text-gris-700">{cantidad(r.cantidad)} {r.unidad}</span>}
                          {!confirmado && (
                            <button type="button" className="-my-0.5 shrink-0 rounded-md p-1 text-gris-400 transition hover:bg-rojo/10 hover:text-rojo disabled:opacity-40" disabled={quitarReq.isPending}
                              onClick={() => setQuitando({ id: r.id, concepto: r.concepto, tipo: r.tipo })} aria-label={'Quitar ' + r.concepto} title="Quitar de la lista">
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          )}

          {p.datos_pendientes.length > 0 && confirmado && (
            <div className="mt-5 rounded-xl bg-verde/10 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-bold text-verde"><CheckCircle2 className="size-4" /> Resuelto al continuar</div>
              <ul className="space-y-1.5 text-sm text-gris-600">{p.datos_pendientes.map((d, i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-verde" />{d.pregunta}</li>)}</ul>
              <p className="mt-3 text-xs text-gris-500">Se siguió con lo indicado o lo más habitual. Si algo no es así, corrígelo en las líneas de abajo.</p>
            </div>
          )}
          {p.datos_pendientes.length > 0 && !confirmado && (
            <div className="mt-5 rounded-xl bg-amarillo-100/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-bold text-amarillo-600"><HelpCircle className="size-4" /> Falta saber</div>
              <ul className="space-y-3 text-sm text-tinta">{p.datos_pendientes.map((d, i) => (
                <li key={i}>
                  <div className="flex gap-2"><span className="text-amarillo-600">•</span>{d.pregunta}</div>
                  {d.confirmar && (
                    <div className="mt-2 flex flex-wrap gap-2 pl-4">
                      <Boton variante="secundario" className="!px-3 !py-1.5 text-xs" icono={<Check className="size-3.5" />} cargando={confirmarDato.isPending && confirmarDato.variables === d.confirmar}
                        onClick={() => confirmarDato.mutate(d.confirmar as string)}>{d.confirmar_texto ?? 'Sí, es correcto así'}</Boton>
                      {d.corregir && <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Pencil className="size-3.5" />}
                        onClick={() => { setTrabajando(['Aplicando tu cambio…', 'Volviendo a interpretar…']); editar.mutate(d.corregir as string) }}>{d.campo === 'variantes_juntas' ? 'Sí, separarlos' : d.campo === 'solo_material' ? 'Sí, añadir la instalación' : 'Corregirlo: ' + d.corregir.charAt(0).toLowerCase() + d.corregir.slice(1)}</Boton>}
                    </div>
                  )}
                </li>
              ))}</ul>
              {!confirmado && p.datos_pendientes.some((d) => d.confirmar) && <p className="mt-3 text-xs font-semibold text-amarillo-600">Para continuar hay que confirmar o corregir lo marcado arriba.</p>}
              {!confirmado && !p.datos_pendientes.some((d) => d.confirmar) && <p className="mt-3 text-xs text-gris-600">Puedes contestarlo abajo, en «Seguir editando», o continuar y completarlo después en las líneas.</p>}
            </div>
          )}

          {!confirmado && (
            <Editar ocupado={editar.isPending}
              alEnviar={(t) => { setTrabajando(['Aplicando tu cambio…', 'Volviendo a interpretar…']); editar.mutate(t) }} />
          )}
        </div>
        {!confirmado && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gris-100 bg-gris-50 px-5 py-4 sm:px-7">
            <p className="text-sm text-gris-500">Al continuar se busca el material y los servicios y se calcula el precio.</p>
            <Boton icono={<Check className="size-4" />} cargando={confirmar.isPending} disabled={p.datos_pendientes.some((d) => d.confirmar)}
              onClick={() => { setTrabajando(['Clasificando el pedido…', 'Buscando en la base de servicios…', 'Buscando el material…', 'Eligiendo lo que mejor encaja…', 'Calculando precios…']); confirmar.mutate() }}>
              Continuar
            </Boton>
          </div>
        )}
      </Tarjeta>

      {/* ---- líneas ---- */}
      {confirmado && (
        <>
          {/* Barra de acciones: se queda fija arriba al bajar, para no tener que volver al principio en presupuestos largos */}
          <div className="sticky top-[3.9rem] z-20 mb-4 mt-8 flex items-center justify-between gap-3 rounded-2xl border border-gris-200/80 bg-white/90 px-3 py-2 shadow-sm backdrop-blur sm:px-4 lg:top-3">
            <h2 className="hidden shrink-0 font-display text-xl font-extrabold sm:block">Presupuesto</h2>
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5 [scrollbar-width:none] sm:flex-initial sm:flex-wrap sm:justify-end sm:overflow-visible [&::-webkit-scrollbar]:hidden [&>*]:shrink-0">
              <Link to={`/presupuestos/${p.id}/documento?modo=cliente`} className="inline-flex items-center gap-1.5 rounded-xl bg-azul-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_20px_-8px_rgb(59_106_185/0.8)] transition hover:bg-azul-600">
                <FileText className="size-4" /> PDF cliente
              </Link>
              <Link to={`/presupuestos/${p.id}/documento?modo=interno`} className="inline-flex items-center gap-1.5 rounded-xl border border-gris-200 bg-white px-4 py-2 text-sm font-semibold transition hover:border-azul-200 hover:bg-azul-50">
                <FileText className="size-4" /> Interno
              </Link>
              <label className="sr-only" htmlFor="estado">Estado</label>
              <select id="estado" value={p.estado} onChange={(e) => estado.mutate(e.target.value)} className="rounded-xl border border-gris-200 bg-white px-3 py-2 text-sm font-semibold">
                {ESTADOS_PRESUPUESTO.map((e) => <option key={e} value={e}>{nombreEstadoPresupuesto(e)}</option>)}
              </select>
              {confirmado && <Boton variante="suave" className="!px-4 !py-2 text-sm" icono={<Bookmark className="size-4" />} onClick={() => setEligiendoTipo(true)}>Compuesto</Boton>}
              {confirmado && <Boton variante={seleccion ? 'principal' : 'suave'} className="!px-4 !py-2 text-sm" icono={<Layers className="size-4" />} onClick={() => setSeleccion(seleccion ? null : [])}>{seleccion ? 'Cancelar unificar' : 'Unificar partidas'}</Boton>}
              <CopiarInforme id={p.id} compacto />
              <Boton variante="secundario" className="!px-4 !py-2 text-sm" icono={<RefreshCw className="size-4" />} cargando={recalcular.isPending}
                onClick={() => { setTrabajando(['Buscando de nuevo…', 'Recalculando precios…']); recalcular.mutate() }}>Recalcular</Boton>
            </div>
          </div>

          <ReglasUsadas reglas={p.reglas_usadas} />
          <PorRevisar lineas={p.lineas} />

          {seleccion && (
            <div className="mb-4 rounded-xl border border-azul-200 bg-azul-50 px-4 py-3 text-sm text-azul-700">
              <strong>Unificar partidas:</strong> marca con la casilla las partidas (material y/o mano de obra) que son del mismo trabajo. El cliente las verá como una sola, pero aquí se conserva el desglose.
            </div>
          )}
          {p.grupos.length > 0 && (
            <section className="mb-6">
              <div className="mb-3 flex items-center justify-between rounded-xl bg-verde/10 px-4 py-2.5">
                <div className="flex items-center gap-2 font-display font-bold text-verde"><Layers className="size-[18px]" /> Partidas unificadas <span className="text-xs font-semibold opacity-70">· {p.grupos.length} · así las ve el cliente</span></div>
                <div className="cifras text-sm font-bold text-verde">{eur(p.grupos.reduce((s, g) => s + g.importe, 0))}</div>
              </div>
              <PartidasRepetidas grupos={p.grupos} presupuestoId={p.id} />
              <div className="flex flex-col gap-3">
                {p.grupos.map((g) => (
                  <GrupoUnificado key={g.id} g={g} guardando={editarGrupo.isPending || separar.isPending || eliminarGrupo.isPending}
                    alGuardarTipo={usuario?.rol === 'admin' ? () => guardarTipo.mutate(g.id) : undefined}
                    alEditar={(cambios) => editarGrupo.mutate({ gid: g.id, cambios })} alSeparar={() => separar.mutate(g.id)} alEliminar={() => eliminarGrupo.mutate(g.id)}>
                    {g.lineas.map((lid) => p.lineas.find((x) => x.id === lid)).filter((x): x is Linea => !!x).map((l) => (
                      <FilaLinea key={l.id} l={l} req={interp?.requerimientos.find((r) => r.id === l.requerimiento_id)} esAdmin={usuario?.rol === 'admin'} guardando={linea.isPending && linea.variables?.lineaId === l.id}
                        alCambiar={(cambios) => linea.mutate({ lineaId: l.id, cambios })} alFijar={() => fijar.mutate(l.id)} />
                    ))}
                  </GrupoUnificado>
                ))}
              </div>
            </section>
          )}
          {([['PRODUCTO', 'Material', Package, 'text-azul-600', 'bg-azul-50'], ['SERVICIO', 'Servicios (mano de obra)', Wrench, 'text-amarillo-600', 'bg-amarillo-100']] as const).map(([tipo, titulo, Icono, tinta, fondo]) => {
            const lineas = p.lineas.filter((l) => l.tipo === tipo && l.grupo_id === null)
            const suma = lineas.filter((l) => l.estado === 'ACEPTADO' || l.estado === 'REVISION').reduce((s, l) => s + l.importe, 0)
            return (
              <section key={tipo} className="mt-6 first:mt-0">
                <div className={clsx('mb-3 flex items-center justify-between rounded-xl px-4 py-2.5', fondo)}>
                  <div className={clsx('flex items-center gap-2 font-display font-bold', tinta)}><Icono className="size-[18px]" /> {titulo} <span className="text-xs font-semibold opacity-70">· {lineas.length}</span></div>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setAnadiendo(anadiendo === tipo ? null : tipo)} className={clsx('inline-flex items-center gap-1 rounded-lg bg-white/70 px-2.5 py-1 text-xs font-bold transition hover:bg-white', tinta)}><Plus className="size-3.5" /> Añadir línea</button>
                    <div className={clsx('cifras text-sm font-bold', tinta)}>{eur(suma)}</div>
                  </div>
                </div>
                {anadiendo === tipo && <AnadirLinea tipo={tipo} ocupado={anadir.isPending || aplicarTipo.isPending} alCerrar={() => setAnadiendo(null)} alAnadir={(c) => anadir.mutate(c)} alCompuesto={(tid, cantidad) => aplicarTipo.mutate({ trabajoId: tid, cantidad })} />}
                {lineas.length === 0 && anadiendo !== tipo && <p className="rounded-xl border border-dashed border-gris-200 px-4 py-3 text-sm text-gris-400">Todavía no hay líneas aquí. Pulsa «Añadir línea» para incluir {tipo === 'PRODUCTO' ? 'material' : 'un servicio'}.</p>}
                <div className="flex flex-col gap-3">
                  <AnimatePresence initial={false}>
                    {lineas.map((l) => <FilaLinea key={l.id} l={l} req={interp?.requerimientos.find((r) => r.id === l.requerimiento_id)} esAdmin={usuario?.rol === 'admin'} guardando={linea.isPending && linea.variables?.lineaId === l.id} alCambiar={(cambios) => linea.mutate({ lineaId: l.id, cambios })} alFijar={() => fijar.mutate(l.id)}
                      seleccion={seleccion && (l.estado === 'ACEPTADO' || l.estado === 'REVISION') ? { marcada: seleccion.includes(l.id), alMarcar: () => setSeleccion((s) => (s ?? []).includes(l.id) ? (s ?? []).filter((x) => x !== l.id) : [...(s ?? []), l.id]) } : undefined} />)}
                  </AnimatePresence>
                </div>
              </section>
            )
          })}

          {seleccion && (
            <div className="sticky bottom-4 z-30 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-azul-200 bg-white px-4 py-3 shadow-[0_10px_40px_-12px_rgb(0_0_0/0.35)]">
              <span className="text-sm font-semibold">{seleccion.length === 0 ? 'Marca las partidas que quieres unificar' : `${seleccion.length} partida${seleccion.length === 1 ? '' : 's'} marcada${seleccion.length === 1 ? '' : 's'}`}{seleccion.length === 1 ? ' · marca al menos otra' : ''}</span>
              <div className="flex gap-2">
                <Boton variante="suave" className="!px-4 !py-2 text-sm" onClick={() => setSeleccion(null)}>Cancelar</Boton>
                <Boton className="!px-4 !py-2 text-sm" icono={<Layers className="size-4" />} disabled={seleccion.length < 2} onClick={() => setUnificando(true)}>Unificar</Boton>
              </div>
            </div>
          )}
          {eligiendoTipo && <ElegirTrabajoTipo ocupado={aplicarTipo.isPending} alCerrar={() => setEligiendoTipo(false)} alElegir={(tid, cantidad) => aplicarTipo.mutate({ trabajoId: tid, cantidad })} />}
          {unificando && seleccion && (
            <UnificarModal presupuestoId={p.id} ids={seleccion} lineas={p.lineas} alCerrar={() => setUnificando(false)}
              alHecho={(r) => { alResponder(r); setUnificando(false); setSeleccion(null); toast.success('Partidas unificadas') }} />
          )}

          <Pagos p={p} alGuardar={alResponder} />
          <NotasPresupuesto p={p} alCambiar={alResponder} />

          <Tarjeta className="ml-auto mt-5 w-full max-w-sm p-5">
            {(['PRODUCTO', 'SERVICIO'] as const).map((t) => {
              const s = p.lineas.filter((l) => l.tipo === t && (l.estado === 'ACEPTADO' || l.estado === 'REVISION')).reduce((a, l) => a + l.importe, 0)
              return s > 0 ? <Fila key={t} texto={t === 'PRODUCTO' ? 'Material' : 'Servicios'} valor={eur(s)} /> : null
            })}
            <div className="mt-2 border-t border-gris-100 pt-2" />
            <Fila texto="Subtotal" valor={eur(p.subtotal)} />
            <Fila texto="IVA" valor={eur(p.iva)} />
            <div className="mt-3 border-t border-gris-100 pt-3"><Fila texto="Total" valor={eur(p.total)} grande /></div>
            {(() => {
              const sinPrecio = p.lineas.filter((l) => l.estado === 'PRODUCTO_NO_ENCONTRADO' || l.estado === 'SERVICIO_NO_ENCONTRADO' || l.estado === 'DATO_PENDIENTE').length
              return sinPrecio > 0 ? (
                <p className="mt-3 flex gap-1.5 rounded-lg bg-amarillo-100/70 p-2.5 text-xs font-semibold text-amarillo-600"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />Este total está incompleto: {sinPrecio === 1 ? 'una línea todavía no tiene precio' : `${sinPrecio} líneas todavía no tienen precio`}. Revísalas antes de enviarlo.</p>
              ) : null
            })()}
            <p className="mt-3 text-xs text-gris-400">Solo suman las líneas «correctas» y «por revisar».</p>
          </Tarjeta>
        </>
      )}
    </div>
  )
}

/** Los datos del cliente (nombre, DNI, teléfono, email y dirección): se ven bajo el número y se corrigen con el lápiz. Es lo que sale en los documentos. */
function DatosCliente({ p, alGuardar }: { p: Presupuesto; alGuardar: (r: { presupuesto: Presupuesto }) => void }) {
  const [editando, setEditando] = useState(false)
  const [d, setD] = useState<DatosClienteForm>(clienteVacio)
  const guardar = useMutation({
    mutationFn: () => api<{ presupuesto: Presupuesto }>('presupuestos/' + p.id, { metodo: 'PATCH', cuerpo: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim()])) }),
    onSuccess: (r) => { alGuardar(r); setEditando(false); toast.success('Datos del cliente guardados') },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido guardar.'),
  })
  const abrir = () => { setD(desdePresupuesto(p)); setEditando(true) }
  const pie = <>creado {fecha(p.created_at)}{p.creado_por ? ' por ' + p.creado_por : ''}</>

  if (!editando) {
    const datos = [p.cliente, p.dni, p.telefono, p.email].filter(Boolean).join(' · ')
    const direccion = direccionEnLinea(p)
    return (
      <div className="mt-1.5 flex flex-col gap-0.5 text-sm text-gris-500">
        <button type="button" onClick={abrir} className="group inline-flex flex-wrap items-center gap-x-1.5 rounded-md text-left transition hover:text-azul-600" title="Editar los datos del cliente">
          <span className={datos ? 'font-medium text-tinta' : 'italic'}>{datos || 'Añadir datos del cliente'}</span>
          <Pencil className="size-3.5 text-gris-400 transition group-hover:text-azul-500" />
        </button>
        {direccion && <span>{direccion}</span>}
        <span>{pie}</span>
      </div>
    )
  }
  return (
    <form className="mt-3 flex flex-col gap-3 rounded-xl border border-azul-100 bg-azul-50/40 p-3" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
      <BuscadorCliente alElegir={(c) => setD(desdeBuscado(c))} />
      <CamposCliente d={d} poner={setD} prefijo="ed" />
      <div className="flex gap-2">
        <Boton type="submit" className="!px-4 !py-2 text-sm" icono={<Check className="size-4" />} cargando={guardar.isPending}>Guardar</Boton>
        <Boton type="button" variante="suave" className="!px-3 !py-2" onClick={() => setEditando(false)} aria-label="Cancelar"><X className="size-4" /></Boton>
      </div>
    </form>
  )
}

/**
 * Las notas y condiciones del presupuesto: salen en el PDF del cliente. Las automáticas entran solas al calcular; se pueden quitar, editar (solo aquí),
 * añadir de la biblioteca o escribir una libre.
 */
function NotasPresupuesto({ p, alCambiar }: { p: Presupuesto; alCambiar: (r: { presupuesto: Presupuesto }) => void }) {
  const { usuario } = useSesion()
  const qc = useQueryClient()
  const notas: NotaPresupuesto[] = p.notas ?? []
  const [libre, setLibre] = useState('')
  const [editando, setEditando] = useState<number | null>(null)
  const [texto, setTexto] = useState('')
  const biblioteca = useQuery({ queryKey: ['notas', 'activas'], queryFn: () => api<{ notas: Nota[] }>('notas?activas=1'), staleTime: 60_000 })
  const disponibles = (biblioteca.data?.notas ?? []).filter((n) => n.activa && !notas.some((x) => x.nota_id === n.id))
  // Tras cada cambio se trae el presupuesto otra vez (las notas viajan con él)
  const recargar = () => api<{ presupuesto: Presupuesto }>('presupuestos/' + p.id).then((r) => alCambiar(r))
  const llamar = useMutation({
    mutationFn: ({ ruta, metodo, cuerpo }: { ruta: string; metodo: 'POST' | 'PATCH' | 'DELETE'; cuerpo?: unknown }) => api(ruta, { metodo, cuerpo }),
    onSuccess: () => recargar(),
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido hacer.'),
  })
  const guardarEnBiblioteca = useMutation({
    mutationFn: (t: string) => api('notas', { metodo: 'POST', cuerpo: { titulo: t.slice(0, 60), texto: t, modo: 'manual' } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notas'] }); toast.success('Guardada en la biblioteca (Admin › Notas)') },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido guardar.'),
  })
  const base = 'presupuestos/' + p.id + '/notas'
  const etiqueta = { auto: 'Automática', biblioteca: 'De la biblioteca', libre: 'Escrita aquí' } as const

  return (
    <Tarjeta className="mt-5 p-5">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Notas y condiciones</h2>
        <span className="text-xs text-gris-500">Salen en el PDF del cliente</span>
      </div>
      {notas.length === 0 && <p className="mb-3 text-sm text-gris-500">Todavía no hay notas. Las automáticas se añaden solas al calcular el presupuesto; también puedes elegir una de la biblioteca o escribir la tuya.</p>}
      <ul className="mb-3 flex flex-col gap-2">
        {notas.map((n, i) => (
          <li key={n.id} className="rounded-xl bg-gris-50 p-3">
            {editando === n.id ? (
              <form onSubmit={(e) => { e.preventDefault(); llamar.mutate({ ruta: base + '/' + n.id, metodo: 'PATCH', cuerpo: { texto } }, { onSuccess: () => setEditando(null) }) }}>
                <textarea autoFocus rows={3} maxLength={2000} className={entradaClase + ' text-sm'} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label={`Texto de la nota ${i + 1}`} />
                <div className="mt-2 flex gap-2">
                  <Boton type="submit" className="!px-3 !py-1.5 text-sm" icono={<Check className="size-4" />} cargando={llamar.isPending}>Guardar</Boton>
                  <Boton type="button" variante="suave" className="!px-3 !py-1.5 text-sm" onClick={() => setEditando(null)}>Cancelar</Boton>
                </div>
              </form>
            ) : (
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-gris-500">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-line text-sm">{n.texto}</p>
                  <span className="mt-1 inline-block text-[11px] font-semibold text-gris-400">{etiqueta[n.origen]}</span>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <button type="button" onClick={() => { setEditando(n.id); setTexto(n.texto) }} className="grid size-8 place-items-center rounded-lg text-gris-400 transition hover:bg-white hover:text-azul-600" aria-label={`Editar la nota ${i + 1}`} title="Editar (solo en este presupuesto)"><Pencil className="size-4" /></button>
                  {usuario?.rol === 'admin' && n.origen === 'libre' && (
                    <button type="button" onClick={() => guardarEnBiblioteca.mutate(n.texto)} className="grid size-8 place-items-center rounded-lg text-gris-400 transition hover:bg-white hover:text-azul-600" aria-label={`Guardar la nota ${i + 1} en la biblioteca`} title="Guardar en la biblioteca para usarla en otros presupuestos"><Bookmark className="size-4" /></button>
                  )}
                  <button type="button" onClick={() => llamar.mutate({ ruta: base + '/' + n.id, metodo: 'DELETE' })} className="grid size-8 place-items-center rounded-lg text-gris-400 transition hover:bg-rojo-50 hover:text-rojo" aria-label={`Quitar la nota ${i + 1}`} title="Quitar del presupuesto"><Trash2 className="size-4" /></button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      {disponibles.length > 0 && (
        <label className="mb-3 flex flex-col gap-1.5 text-xs font-semibold text-gris-600">Añadir una nota de la biblioteca
          <select className={entradaClase + ' !py-2 text-sm font-normal'} value="" onChange={(e) => { if (e.target.value) llamar.mutate({ ruta: base, metodo: 'POST', cuerpo: { nota_id: Number(e.target.value) } }) }}>
            <option value="">Elige una nota…</option>
            {disponibles.map((n) => <option key={n.id} value={n.id}>{n.titulo}</option>)}
          </select>
        </label>
      )}
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (libre.trim()) llamar.mutate({ ruta: base, metodo: 'POST', cuerpo: { texto: libre.trim() } }, { onSuccess: () => setLibre('') }) }}>
        <label className="text-xs font-semibold text-gris-600" htmlFor="nota-libre">Escribir una nota para este presupuesto</label>
        <textarea id="nota-libre" rows={2} maxLength={2000} className={entradaClase + ' text-sm'} placeholder="Por ejemplo: el cliente aporta el cuadro eléctrico; acceso por el garaje." value={libre} onChange={(e) => setLibre(e.target.value)} />
        <div><Boton type="submit" variante="secundario" className="!px-4 !py-2 text-sm" icono={<Plus className="size-4" />} disabled={!libre.trim()} cargando={llamar.isPending}>Añadir nota</Boton></div>
      </form>
    </Tarjeta>
  )
}

/** Intenta copiar un texto de las dos maneras que conocen los navegadores. Devuelve si lo ha conseguido. */
async function copiarTexto(texto: string): Promise<boolean> {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(texto); return true } } catch { /* se prueba la otra */ }
  try {
    const caja = document.createElement('textarea')
    caja.value = texto; caja.style.position = 'fixed'; caja.style.opacity = '0'
    document.body.appendChild(caja); caja.select()
    const ok = document.execCommand('copy')
    caja.remove()
    return ok
  } catch { return false }
}

/**
 * Copia al portapapeles TODO lo del presupuesto (pedido, lo que entendió la IA, cada línea, cambios, totales, reglas, actividad) para pegarlo en el chat.
 * Se pide al servidor en cada clic, así siempre es lo de ahora. Si el navegador no deja copiar solo, se enseña el texto ya seleccionado para copiarlo con Ctrl+C.
 */
function CopiarInforme({ id, compacto }: { id: number; compacto?: boolean }) {
  const [estado, setEstado] = useState<'reposo' | 'copiando' | 'copiado'>('reposo')
  const [manual, setManual] = useState<string | null>(null)
  const avisar = (texto: string) => {
    setEstado('copiado')
    toast.success('Informe copiado: pégalo en el chat', { description: `${texto.length.toLocaleString('es-ES')} caracteres, con lo que hay ahora en el presupuesto` })
    setTimeout(() => setEstado('reposo'), 2500)
  }
  const copiar = async () => {
    setEstado('copiando')
    const respuesta = api<{ texto: string }>(`presupuestos/${id}/informe`).then((r) => r.texto)
    let texto = ''
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        // El portapapeles se rellena con una promesa: así el navegador lo permite aunque la respuesta tarde un momento
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': respuesta.then((t) => { texto = t; return new Blob([t], { type: 'text/plain' }) }) })])
        return avisar(texto)
      }
    } catch { /* se sigue con el otro camino */ }
    try { texto = texto || await respuesta } catch (e) { setEstado('reposo'); return void toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido preparar el informe. Prueba otra vez.') }
    if (await copiarTexto(texto)) return avisar(texto)
    setEstado('reposo')
    setManual(texto)   // el navegador no deja copiar solo: se enseña para copiarlo a mano
  }
  const icono = estado === 'copiado' ? <Check className="size-4 text-verde" /> : <ClipboardCopy className="size-4" />
  const texto = estado === 'copiado' ? 'Copiado' : 'Copiar informe'
  return (
    <>
      {compacto
        ? <Boton variante="suave" className="!px-3 !py-2 text-sm" icono={icono} cargando={estado === 'copiando'} onClick={copiar} title="Copia todo lo de este presupuesto para pegarlo en el chat" aria-label="Copiar el informe del presupuesto"><span className="max-xl:hidden">{texto}</span></Boton>
        : <Boton variante="suave" className="!px-3 !py-1.5 text-sm" icono={icono} cargando={estado === 'copiando'} onClick={copiar} title="Copia todo lo de este presupuesto para pegarlo en el chat">{texto}</Boton>}
      {manual !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-azul-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Informe del presupuesto" onClick={() => setManual(null)}>
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-4 shadow-flota sm:p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">Copia el informe</h2>
            <p className="mt-1 text-sm text-gris-500">El navegador no ha dejado copiarlo solo. El texto está seleccionado: pulsa <strong>Ctrl+C</strong> (o «Copiar» en el móvil) y pégalo en el chat.</p>
            <textarea autoFocus readOnly value={manual} onFocus={(e) => e.currentTarget.select()} className="mt-3 min-h-64 flex-1 resize-none rounded-xl border border-gris-200 bg-gris-50 p-3 font-mono text-xs" aria-label="Texto del informe" />
            <div className="mt-3 flex justify-end"><Boton onClick={() => setManual(null)} className="!px-4 !py-2 text-sm">Cerrar</Boton></div>
          </div>
        </div>
      )}
    </>
  )
}

/** Las reglas de la empresa que se le pasaron a la IA al calcular este presupuesto (plegable). Las que de verdad aplicó a una línea salen marcadas en esa línea. */
function ReglasUsadas({ reglas }: { reglas?: { nombre: string; condicion: string; accion: string }[] | null }) {
  const [abierto, setAbierto] = useState(false)
  if (reglas === undefined) return null
  return (
    <div className="mb-4 rounded-xl border border-gris-200 bg-white">
      <button type="button" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm">
        <ScrollText className="size-4 shrink-0 text-azul-500" />
        <span className="min-w-0 flex-1 font-semibold">
          {reglas === null ? 'Reglas de la empresa: este presupuesto es anterior y no guardó cuáles se usaron' : reglas.length === 0 ? 'No había reglas de la empresa activas al calcularlo' : `Se le pasaron a la IA ${reglas.length} ${reglas.length === 1 ? 'regla' : 'reglas'} de la empresa`}
        </span>
        {reglas && reglas.length > 0 && <span className="flex items-center gap-1 text-xs font-semibold text-azul-600">{abierto ? 'Ocultar' : 'Ver'}<ChevronDown className={clsx('size-4 transition-transform', abierto && 'rotate-180')} /></span>}
      </button>
      {abierto && reglas && reglas.length > 0 && (
        <div className="border-t border-gris-100 px-4 py-3">
          <p className="mb-2 text-xs text-gris-500">Son instrucciones que la IA debe seguir cuando se cumple su condición. En cada línea aparece «Regla aplicada» si se apoyó en alguna.</p>
          <ul className="grid gap-2">
            {reglas.map((r) => (
              <li key={r.nombre} className="text-sm [overflow-wrap:anywhere]">
                <div className="font-semibold">{r.nombre}</div>
                <div className="text-gris-600"><span className="text-gris-400">Cuando</span> {r.condicion} <span className="text-gris-400">→</span> {r.accion}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Cómo paga el cliente: contado o en plazos, con los importes calculados sobre el total. Sale desglosado en el PDF. */
function Pagos({ p, alGuardar }: { p: Presupuesto; alGuardar: (r: { presupuesto: Presupuesto }) => void }) {
  const original = p.condiciones_pago ? { modalidad: p.condiciones_pago.modalidad, plazos: p.condiciones_pago.plazos.map(({ porcentaje, cuando }) => ({ porcentaje, cuando })), nota: p.condiciones_pago.nota } as CondicionesPagoDatos : null
  const [valor, setValor] = useState<CondicionesPagoDatos | null>(original)
  const huella = (c: CondicionesPagoDatos | null) => JSON.stringify(c && { m: c.modalidad, p: c.plazos.map((x) => [Number(String(x.porcentaje).replace(',', '.')), x.cuando]), n: c.nota || '' })
  const cambiado = huella(valor) !== huella(original)
  const guardar = useMutation({
    mutationFn: () => api<{ presupuesto: Presupuesto }>('presupuestos/' + p.id + '/pago', { metodo: 'PUT', cuerpo: valor ? { ...valor, plazos: valor.plazos.map((x) => ({ porcentaje: Number(String(x.porcentaje).replace(',', '.')), cuando: x.cuando })) } : null }),
    onSuccess: (r) => { alGuardar(r); toast.success(valor ? 'Forma de pago guardada' : 'Forma de pago quitada') },
    onError: (e) => toast.error(e instanceof ErrorApi ? e.message : 'No se ha podido guardar.'),
  })
  const problema = problemaPago(valor)
  return (
    <Tarjeta className="mt-5 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Forma de pago</h2>
        {cambiado && (
          <Boton type="button" className="!px-4 !py-2 text-sm" icono={<Check className="size-4" />} cargando={guardar.isPending} disabled={!!problema} onClick={() => guardar.mutate()}>Guardar forma de pago</Boton>
        )}
      </div>
      <CondicionesPago valor={valor} onChange={setValor} total={p.total} prefijo="pres-pago" />
      {!valor && <p className="mt-2 text-xs text-gris-500">Sin forma de pago: el PDF no dirá cuánto se paga ni cuándo. Elige una opción para ponerla.</p>}
      {p.condiciones_pago?.predeterminada && !cambiado && <p className="mt-2 text-xs text-gris-500">Es la forma de pago predeterminada (se cambia en Admin › Ajustes). Si este cliente paga de otra manera, elígela aquí y guárdala.</p>}
      {p.datos_bancarios && <p className="mt-2 text-xs text-gris-600"><span className="font-semibold">Se paga a:</span> {p.datos_bancarios.titular} · IBAN {p.datos_bancarios.iban}</p>}
    </Tarjeta>
  )
}

function Fila({ texto, valor, grande }: { texto: string; valor: ReactNode; grande?: boolean }) {
  return <div className={clsx('flex items-baseline justify-between', grande ? 'text-lg font-extrabold' : 'text-sm text-gris-600')}><span>{texto}</span><span className="cifras">{valor}</span></div>
}

/** «Seguir editando»: un cambio en lenguaje natural; la IA solo reinterpreta eso. */
function Editar({ alEnviar, ocupado }: { alEnviar: (texto: string) => void; ocupado: boolean }) {
  const [t, setT] = useState('')
  return (
    <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { alEnviar(t.trim()); setT('') } }}>
      <label htmlFor="cambio" className="mb-1.5 block text-sm font-semibold">Seguir editando</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="cambio" className={entradaClase} value={t} onChange={(e) => setT(e.target.value)} placeholder="Ej.: son 12 metros, y el cargador es trifásico" />
        <div className="flex shrink-0 items-center gap-2">
          <Dictado alTexto={(x) => setT((y) => (y.trim() ? y.replace(/\s+$/, '') + ' ' : '') + x)} />
          <Boton type="submit" variante="secundario" cargando={ocupado} disabled={!t.trim()} icono={<Pencil className="size-4" />} className="shrink-0">Aplicar</Boton>
        </div>
      </div>
    </form>
  )
}

/** Una partida unificada: lo que ve el cliente (título, descripción, importe) y, desplegable, el desglose original. */
function GrupoUnificado({ g, guardando, alEditar, alSeparar, alEliminar, alGuardarTipo, children }: { g: Grupo; guardando: boolean; alEditar: (c: Record<string, unknown>) => void; alSeparar: () => void; alEliminar: () => void; alGuardarTipo?: () => void; children: ReactNode }) {
  const [editando, setEditando] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [separando, setSeparando] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const [t, setT] = useState(g.titulo)
  const [d, setD] = useState(g.descripcion)
  return (
    <div className={clsx('rounded-2xl border border-verde/30 bg-white p-4 shadow-tarjeta sm:p-5', guardando && 'animate-pulse')}>
      {editando ? (
        <div className="grid gap-2">
          <label className="text-xs font-semibold text-gris-600">Título (lo que ve el cliente)<input className={entradaClase + ' mt-1 !py-2'} maxLength={200} value={t} onChange={(e) => setT(e.target.value)} /></label>
          <label className="text-xs font-semibold text-gris-600">Descripción<textarea className={entradaClase + ' mt-1 min-h-20 !py-2'} maxLength={1000} value={d} onChange={(e) => setD(e.target.value)} /></label>
          <div className="flex gap-2">
            <Boton className="!px-4 !py-2 text-sm" icono={<Check className="size-4" />} disabled={!t.trim()} onClick={() => { alEditar({ titulo: t, descripcion: d }); setEditando(false) }}>Guardar</Boton>
            <Boton variante="suave" className="!px-3 !py-2" onClick={() => { setEditando(false); setT(g.titulo); setD(g.descripcion) }} aria-label="Cancelar"><X className="size-4" /></Boton>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <div className="font-semibold leading-snug">{g.titulo}</div>
            {g.descripcion && <p className="mt-1 text-sm text-gris-500">{g.descripcion}</p>}
          </div>
          <div className="cifras shrink-0 text-right font-display text-lg font-extrabold">{eur(g.importe)}</div>
        </div>
      )}
      {!editando && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Pencil className="size-3.5" />} onClick={() => { setT(g.titulo); setD(g.descripcion); setEditando(true) }}>Editar título y descripción</Boton>
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<ChevronDown className={clsx('size-3.5 transition-transform', abierto && 'rotate-180')} />} onClick={() => setAbierto(!abierto)}>{abierto ? 'Ocultar desglose' : `Ver desglose (${g.lineas.length})`}</Boton>
          {alGuardarTipo && <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Bookmark className="size-3.5" />} onClick={alGuardarTipo}>Guardar como compuesto</Boton>}
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs hover:!text-rojo" icono={<Undo2 className="size-3.5" />} onClick={() => setSeparando(true)}>Separar</Boton>
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs hover:!text-rojo" icono={<Trash2 className="size-3.5" />} onClick={() => setEliminando(true)}>Eliminar partida</Boton>
        </div>
      )}
      {abierto && <div className="mt-4 flex flex-col gap-3 border-l-2 border-verde/30 pl-3">{children}</div>}
      <Confirmar abierto={eliminando} titulo="¿Eliminar esta partida?" icono={<Trash2 className="size-6" />} textoConfirmar="Sí, eliminar" cargando={guardando}
        alCancelar={() => setEliminando(false)} alConfirmar={() => { setEliminando(false); alEliminar() }}>
        <p>Se borra «{g.titulo}» con sus {g.lineas.length} líneas y el total del presupuesto baja {eur(g.importe)}.</p>
        <p className="mt-2 font-semibold text-gris-600">No se puede deshacer. Si solo quieres verlas por separado, usa «Separar».</p>
      </Confirmar>
      <Confirmar abierto={separando} titulo="¿Separar esta partida?" icono={<Undo2 className="size-6" />} textoConfirmar="Sí, separar" cargando={guardando}
        alCancelar={() => setSeparando(false)} alConfirmar={() => { setSeparando(false); alSeparar() }}>
        <p>Las {g.lineas.length} líneas volverán a verse por separado y el cliente dejará de ver «{g.titulo}» como una sola partida.</p>
        <p className="mt-2 font-semibold text-gris-600">No se pierde nada: el total y los precios siguen igual.</p>
      </Confirmar>
    </div>
  )
}

/** Elegir un compuesto para meterlo en el presupuesto, con la cantidad (los componentes proporcionales se multiplican). */
function ElegirTrabajoTipo({ ocupado, alElegir, alCerrar }: { ocupado: boolean; alElegir: (id: number, cantidad: number) => void; alCerrar: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Compuestos" onClick={alCerrar}>
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold">Añadir un compuesto</h2>
            <p className="mt-1 text-sm text-gris-500">Mete de una vez todos sus productos y servicios, con los precios de hoy.</p>
          </div>
          <Boton variante="suave" className="!px-2.5 !py-1.5" onClick={alCerrar} aria-label="Cerrar"><X className="size-4" /></Boton>
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto"><ListaCompuestos ocupado={ocupado} alElegir={alElegir} autoFoco /></div>
      </div>
    </div>
  )
}

const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Buscar entre los compuestos (por su nombre, descripción, palabras o componentes) y añadir uno con su cantidad. */
export function ListaCompuestos({ ocupado, alElegir, autoFoco }: { ocupado: boolean; alElegir: (id: number, cantidad: number) => void; autoFoco?: boolean }) {
  const [filtro, setFiltro] = useState('')
  const q = useQuery({ queryKey: ['trabajos-tipo'], queryFn: () => api<{ trabajos: TrabajoTipo[] }>('trabajos-tipo') })
  const palabras = plano(filtro).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 2)
  const lista = (q.data?.trabajos ?? []).filter((t) => {
    const texto = plano([t.titulo, t.descripcion ?? '', t.palabras, ...t.lineas.map((l) => l.concepto)].join(' '))
    return palabras.every((w) => texto.includes(w.slice(0, Math.max(3, w.length - 2))))
  })
  return (
    <div>
      <input className={entradaClase + ' !py-2'} placeholder="Buscar compuesto… (ej.: split, cuadro, punto de luz)" value={filtro} onChange={(e) => setFiltro(e.target.value)} autoFocus={autoFoco} aria-label="Buscar compuesto" />
      <div className="mt-2">
        {q.isLoading && <Cargando />}
        {q.error && <Aviso>{(q.error as Error).message}</Aviso>}
        {q.data && q.data.trabajos.length === 0 && <p className="rounded-xl border border-dashed border-gris-200 p-6 text-center text-sm text-gris-500">Todavía no hay compuestos. Un administrador los crea en Admin › Compuestos, o desde una partida unificada con «Guardar como compuesto».</p>}
        {q.data && q.data.trabajos.length > 0 && lista.length === 0 && <p className="p-4 text-center text-sm text-gris-500">No hay ninguno con esa búsqueda.</p>}
        <ul className="grid gap-2">
          {lista.map((t) => <FilaCompuesto key={t.id} t={t} ocupado={ocupado} alElegir={alElegir} />)}
        </ul>
      </div>
    </div>
  )
}

function FilaCompuesto({ t, ocupado, alElegir }: { t: TrabajoTipo; ocupado: boolean; alElegir: (id: number, cantidad: number) => void }) {
  const [cant, setCant] = useState('1')
  const [ver, setVer] = useState(false)
  const n = Number(cant.replace(',', '.'))
  const vacio = t.lineas.length === 0
  return (
    <li className="rounded-xl border border-gris-200 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <div className="font-semibold leading-snug">{t.titulo}</div>
          {t.descripcion && <p className="mt-0.5 line-clamp-2 text-xs text-gris-500">{t.descripcion}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gris-400">
            <span className={clsx('rounded-full px-2 py-0.5 font-semibold', t.mostrar === 'UNIFICADO' ? 'bg-verde/10 text-verde' : 'bg-azul-50 text-azul-700')}>{t.mostrar === 'UNIFICADO' ? 'El cliente ve una sola partida' : 'El cliente ve el desglose'}</span>
            <button type="button" className="font-semibold text-azul-600 hover:underline" onClick={() => setVer((v) => !v)}>{t.lineas.length} componentes{ver ? ' ▲' : ' ▼'}</button>
            {t.lineas.some((l) => !l.disponible) && <span className="text-amarillo-600">· alguno ya no está en el catálogo</span>}
          </div>
        </div>
        <div className="cifras shrink-0 text-right"><div className="font-display font-extrabold">{eur(t.importe)}</div><div className="text-[11px] text-gris-400">1 ud, sin IVA</div></div>
        <div className="flex shrink-0 items-center gap-2">
          <input className={entradaClase + ' !w-16 !py-1.5 text-right'} inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} aria-label={'Cantidad de ' + t.titulo} />
          <Boton variante="secundario" className="!px-3 !py-1.5 text-xs" icono={<Plus className="size-3.5" />} cargando={ocupado} disabled={vacio || !(n > 0)} onClick={() => alElegir(t.id, n)}>Añadir</Boton>
        </div>
      </div>
      {ver && (
        <ul className="mt-2 divide-y divide-gris-100 rounded-lg bg-gris-50 text-xs">
          {t.lineas.map((l) => (
            <li key={l.id} className="flex items-center gap-2 px-3 py-1.5">
              {l.tipo === 'PRODUCTO' ? <Package className="size-3.5 shrink-0 text-azul-500" /> : <Wrench className="size-3.5 shrink-0 text-amarillo-600" />}
              <span className="min-w-0 flex-1">{l.concepto}</span>
              <span className="cifras shrink-0 text-gris-600">{String(l.cantidad).replace('.', ',')} {l.unidad}{!l.proporcional && <span className="ml-1 text-gris-400">(fijo)</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** Confirmar la unificación: la IA propone título y descripción, y se pueden editar antes de confirmar. */
function UnificarModal({ presupuestoId, ids, lineas, alCerrar, alHecho }: { presupuestoId: number; ids: number[]; lineas: Linea[]; alCerrar: () => void; alHecho: (r: { presupuesto: Presupuesto }) => void }) {
  const [t, setT] = useState('')
  const [d, setD] = useState('')
  const elegidas = lineas.filter((l) => ids.includes(l.id))
  const propuesta = useQuery({
    queryKey: ['propuesta-unificar', presupuestoId, ids.join(',')],
    queryFn: () => api<{ titulo: string; descripcion: string; importe: number }>(`presupuestos/${presupuestoId}/unificar/propuesta`, { metodo: 'POST', cuerpo: { lineas: ids } }),
    staleTime: 0, gcTime: 0, retry: false,
  })
  const [listo, setListo] = useState(false)
  if (propuesta.data && !listo) { setT(propuesta.data.titulo ?? ''); setD(propuesta.data.descripcion ?? ''); setListo(true) }
  const confirmar = useMutation({
    mutationFn: () => api<{ presupuesto: Presupuesto }>(`presupuestos/${presupuestoId}/unificar`, { metodo: 'POST', cuerpo: { lineas: ids, titulo: t, descripcion: d } }),
    onSuccess: alHecho,
    onError: (e) => toast.error(e instanceof Error ? e.message : 'No se ha podido unificar.'),
  })
  const suma = elegidas.reduce((s, l) => s + l.importe, 0)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Unificar partidas">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <h2 className="font-display text-xl font-extrabold">Unificar {elegidas.length} partidas</h2>
        <p className="mt-1 text-sm text-gris-500">El cliente verá una sola partida con el precio total. Aquí dentro se conserva el desglose, con costes y márgenes.</p>
        <ul className="mt-3 divide-y divide-gris-100 rounded-xl border border-gris-200 text-sm">
          {elegidas.map((l) => (
            <li key={l.id} className="flex items-center gap-2 px-3 py-2">
              {l.tipo === 'PRODUCTO' ? <Package className="size-4 shrink-0 text-azul-500" /> : <Wrench className="size-4 shrink-0 text-amarillo-600" />}
              <span className="min-w-0 flex-1 truncate">{l.concepto}</span>
              <span className="cifras shrink-0 font-semibold">{eur(l.importe)}</span>
            </li>
          ))}
          <li className="flex items-center justify-between bg-gris-50 px-3 py-2 font-bold"><span>Precio de la partida unificada</span><span className="cifras">{eur(suma)}</span></li>
        </ul>
        {propuesta.isLoading && <div className="mt-4"><Cargando texto="Preparando un título y una descripción…" /></div>}
        {propuesta.error && <div className="mt-4"><Aviso>No se ha podido preparar la propuesta: escribe tú el título y la descripción.</Aviso></div>}
        {(listo || propuesta.error) && (
          <div className="mt-4 grid gap-3">
            <label className="text-xs font-semibold text-gris-600">Título (lo que ve el cliente)<input className={entradaClase + ' mt-1'} maxLength={200} value={t} onChange={(e) => setT(e.target.value)} autoFocus /></label>
            <label className="text-xs font-semibold text-gris-600">Descripción<textarea className={entradaClase + ' mt-1 min-h-24'} maxLength={1000} value={d} onChange={(e) => setD(e.target.value)} /></label>
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Boton variante="suave" className="!px-4 !py-2 text-sm" onClick={alCerrar}>Cancelar</Boton>
          <Boton className="!px-4 !py-2 text-sm" icono={<Check className="size-4" />} cargando={confirmar.isPending} disabled={!t.trim() || (!listo && !propuesta.error)} onClick={() => confirmar.mutate()}>Confirmar</Boton>
        </div>
      </div>
    </div>
  )
}

/** Avisa si hay dos o más partidas unificadas con el mismo título (suele ser un clic doble o aplicar dos veces lo mismo). Si es a propósito, se marca «Sí, son dos» y no vuelve a avisar. */
function PartidasRepetidas({ grupos, presupuestoId }: { grupos: Grupo[]; presupuestoId: number }) {
  const clave = (t: string) => t.trim().toLowerCase()
  const leerOk = (): string[] => { try { return JSON.parse(localStorage.getItem('clim.dupok.' + presupuestoId) ?? '[]') } catch { return [] } }
  const [ok, setOk] = useState<string[]>(leerOk)
  const cuenta = new Map<string, { titulo: string; n: number }>()
  for (const g of grupos) { const k = clave(g.titulo); cuenta.set(k, { titulo: g.titulo, n: (cuenta.get(k)?.n ?? 0) + 1 }) }
  const repetidas = [...cuenta.entries()].filter(([k, v]) => v.n > 1 && !ok.includes(k))
  if (repetidas.length === 0) return null
  const confirmar = (k: string) => { const nuevo = [...ok, k]; setOk(nuevo); try { localStorage.setItem('clim.dupok.' + presupuestoId, JSON.stringify(nuevo)) } catch { /* sin almacenamiento: solo vale hasta recargar */ } }
  return (
    <div className="mb-3 flex flex-col gap-2">
      {repetidas.map(([k, v]) => (
        <div key={k} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amarillo-300 bg-amarillo-100/70 px-4 py-3 text-sm">
          <AlertTriangle className="size-4 shrink-0 text-amarillo-600" />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong>Hay {v.n} partidas iguales:</strong> «{v.titulo}». ¿Es a propósito? Si no, usa «Eliminar partida» en la que sobre: el cliente pagaría {v.n} veces lo mismo.</span>
          <Boton type="button" variante="secundario" className="!px-3 !py-1.5 text-xs" onClick={() => confirmar(k)}>Sí, son {v.n}</Boton>
        </div>
      ))}
    </div>
  )
}

/** Añadir una línea al presupuesto: del catálogo (con Novelec para el material) o libre, para lo que no está en ningún catálogo. */
export function AnadirLinea({ tipo, ocupado, alAnadir, alCerrar, alCompuesto }: { tipo: 'PRODUCTO' | 'SERVICIO'; ocupado: boolean; alAnadir: (cuerpo: Record<string, unknown>) => void; alCerrar: () => void; alCompuesto?: (id: number, cantidad: number) => void }) {
  const [modo, setModo] = useState<'catalogo' | 'libre' | 'compuesto'>('catalogo')
  const [f, setF] = useState({ concepto: '', cantidad: '1', unidad: tipo === 'PRODUCTO' ? 'ud' : 'servicio', precio: '', descripcion: '' })
  const numero = (s: string) => Number(s.replace(',', '.'))
  function enviar(e: FormEvent) {
    e.preventDefault()
    const c = numero(f.cantidad), pr = numero(f.precio)
    if (!f.concepto.trim()) return toast.error('Escribe qué es.')
    if (!(c > 0)) return toast.error('La cantidad tiene que ser mayor que 0.')
    if (!(pr >= 0) || f.precio.trim() === '') return toast.error('Pon el precio (sin IVA).')
    alAnadir({ tipo, concepto: f.concepto.trim(), cantidad: c, unidad: f.unidad.trim() || 'ud', precio_unitario: pr, descripcion: f.descripcion.trim() })
  }
  return (
    <div className="mb-3 rounded-2xl border border-azul-100 bg-white p-3 shadow-tarjeta">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-gris-100 p-0.5 text-xs font-semibold">
          {([['catalogo', 'Del catálogo'], ['libre', 'Línea libre'], ...(alCompuesto ? [['compuesto', 'Compuesto']] as const : [])] as const).map(([k, t]) => (
            <button key={k} type="button" onClick={() => setModo(k)} className={clsx('rounded-md px-3 py-1.5 transition', modo === k ? 'bg-white text-azul-700 shadow-sm' : 'text-gris-500')}>{t}</button>
          ))}
        </div>
        <Boton variante="suave" className="!px-2.5 !py-1.5" onClick={alCerrar} aria-label="Cerrar"><X className="size-4" /></Boton>
      </div>
      {modo === 'compuesto' && alCompuesto ? (
        <div className="mt-3"><ListaCompuestos ocupado={ocupado} alElegir={alCompuesto} /></div>
      ) : modo === 'catalogo' ? (
        <div className="-mx-3 -mb-3 sm:[&>div]:ml-0">
          <BuscadorElemento tipo={tipo} inicial="" alCerrar={alCerrar} alElegir={(c) => alAnadir({ fuente: c.fuente, id: c.id, cantidad: 1 })} />
          <p className="px-4 pb-3 text-xs text-gris-400">Se añade con cantidad 1; después puedes cambiarla en «Editar».</p>
        </div>
      ) : (
        <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_6rem_6rem_8rem_auto] sm:items-end" onSubmit={enviar}>
          <label className="text-xs font-semibold text-gris-600">Qué es<input autoFocus className={entradaClase + ' mt-1 !py-2'} value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} placeholder={tipo === 'PRODUCTO' ? 'Ej.: Soporte de pared especial' : 'Ej.: Desplazamiento fuera de zona'} /></label>
          <label className="text-xs font-semibold text-gris-600">Cantidad<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={f.cantidad} onChange={(e) => setF({ ...f, cantidad: e.target.value })} /></label>
          <label className="text-xs font-semibold text-gris-600">Unidad<input className={entradaClase + ' mt-1 !py-2'} maxLength={20} value={f.unidad} onChange={(e) => setF({ ...f, unidad: e.target.value })} /></label>
          <label className="text-xs font-semibold text-gris-600">Precio (€, sin IVA)<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={f.precio} onChange={(e) => setF({ ...f, precio: e.target.value })} /></label>
          <Boton type="submit" cargando={ocupado} className="!px-4 !py-2 text-sm" icono={<Plus className="size-4" />}>Añadir</Boton>
          <label className="text-xs font-semibold text-gris-600 sm:col-span-5">Descripción (opcional): para qué sirve, medidas, detalles<textarea rows={2} maxLength={1000} className={entradaClase + ' mt-1 !py-2'} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} placeholder="Ej.: Soporte de pared para unidad exterior, hasta 80 kg" /></label>
        </form>
      )}
    </div>
  )
}

/** Busca en el catálogo (y, para material, también en Novelec) para cambiar lo que eligió la IA por otra cosa. */
export function BuscadorElemento({ tipo, inicial, alElegir, alCerrar, alCrear, autoBuscar = true, sinCerrar = false }: { tipo: 'PRODUCTO' | 'SERVICIO'; inicial: string; alElegir: (c: Candidato) => void; alCerrar: () => void; alCrear?: () => void; autoBuscar?: boolean; sinCerrar?: boolean }) {
  const [texto, setTexto] = useState(inicial)
  const [buscado, setBuscado] = useState(autoBuscar ? inicial : '')   // al abrir busca lo parecido a lo pedido (o espera a que se pulse «Buscar»)
  const [novelec, setNovelec] = useState(true)
  const [prov, setProv] = useState('')   // vacío = de todos los proveedores
  const [anadiendo, setAnadiendo] = useState(false)
  const esProducto = tipo === 'PRODUCTO'
  const provs = useQuery({ queryKey: ['proveedores'], enabled: esProducto, staleTime: 300_000, queryFn: () => api<{ proveedores: Proveedor[] }>('proveedores') })
  const nombresProv = (provs.data?.proveedores ?? []).filter((x) => x.utiles > 0).map((x) => x.proveedor)
  const q = useQuery({
    queryKey: ['catalogo', tipo, buscado, novelec, prov],
    enabled: buscado.length >= 2,
    queryFn: () => api<{ resultados: Candidato[] }>(`${esProducto ? 'productos' : 'servicios'}?q=${encodeURIComponent(buscado)}${esProducto && novelec ? '&novelec=1' : ''}${esProducto && prov ? '&proveedor=' + encodeURIComponent(prov) : ''}`),
    staleTime: 60_000,
  })

  return (
    <div className="mt-3 rounded-xl border border-azul-100 bg-azul-50/40 p-3 sm:ml-12">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setBuscado(texto.trim()) }}>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gris-400" />
          <input autoFocus={autoBuscar} className={entradaClase + ' !py-2 pl-9'} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={esProducto ? 'Ej.: cable 6 mm H07V-K' : 'Ej.: tendido de línea'} aria-label="Qué buscar" />
        </div>
        <Boton type="submit" className="!px-4 !py-2 text-sm" disabled={texto.trim().length < 2} cargando={q.isFetching}>Buscar</Boton>
        {!sinCerrar && <Boton type="button" variante="suave" className="!px-3 !py-2" onClick={alCerrar} aria-label="Cerrar"><X className="size-4" /></Boton>}
      </form>
      {esProducto && nombresProv.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Proveedor">
          <span className="text-xs font-semibold text-gris-500">Proveedor:</span>
          {['', ...nombresProv].map((n) => (
            <button key={n || 'todos'} type="button" onClick={() => setProv(n)} aria-pressed={prov === n}
              className={clsx('rounded-full border px-3 py-1 text-xs font-semibold transition', prov === n ? 'border-azul-500 bg-azul-500 text-white' : 'border-gris-200 bg-white text-gris-600 hover:border-azul-300')}>{n || 'Todos'}</button>
          ))}
        </div>
      )}
      {esProducto && (
        <label className="mt-2 flex items-center gap-2 text-xs text-gris-600"><input type="checkbox" checked={novelec} onChange={(e) => setNovelec(e.target.checked)} /> Buscar primero en la web de Novelec y de Solar Fácil (precios de profesional) y después en el catálogo guardado</label>
      )}
      {q.isFetching && <Cargando texto={esProducto && novelec ? 'Buscando en la web de los proveedores y en el catálogo…' : 'Buscando…'} />}
      {q.error && <div className="mt-2"><Aviso>{(q.error as Error).message}</Aviso></div>}
      {q.data && q.data.resultados.length === 0 && !q.isFetching && <p className="p-3 text-sm text-gris-500">No hay resultados{prov ? ` de ${prov}` : ''}. Prueba con menos palabras{esProducto ? ' o añade el producto tú con el botón de abajo' : ''}.</p>}
      <div className="mt-2 max-h-80 overflow-y-auto rounded-lg bg-white">
        {([['web', 'De la web de Novelec (precio de hoy)'], ['catalogo', 'Del catálogo guardado']] as const).map(([origen, titulo]) => {
          const lista = (q.data?.resultados ?? []).filter((c) => (c.origen ?? 'catalogo') === origen)
          if (lista.length === 0) return null
          return (
            <div key={origen}>
              {esProducto && <div className="sticky top-0 bg-gris-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-gris-500">{titulo} · {lista.length}</div>}
              <ul className="divide-y divide-gris-100">
                {lista.map((c) => (
                  <li key={c.fuente + c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
                    <Foto src={c.imagen} alt={c.nombre} className="size-12" relleno={<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-dashed border-gris-200 text-gris-300" title="Sin foto"><Package className="size-5" /></div>} />
                    <div className="min-w-0 basis-[10rem] [overflow-wrap:anywhere] sm:basis-0 sm:flex-1">
                      <div className="text-sm font-medium leading-snug">{c.nombre}</div>
                      <div className="text-xs text-gris-400">{[c.proveedor ?? 'Base maestra', c.codigo].filter(Boolean).join(' · ')}</div>
                      {esProducto && <MarcaProducto c={c} />}
                      {esProducto && c.descripcion && <p className="mt-0.5 line-clamp-2 text-xs text-gris-500">{c.descripcion}</p>}
                      {esProducto && c.origen !== 'web' && <PrecioDelDia c={c} />}
                    </div>
                    <div className="cifras shrink-0 text-right text-xs text-gris-600"><div className="font-semibold text-tinta">{eur(c.precio)}</div>{esProducto ? (c.iva_incluido ? 'con IVA' : 'sin IVA') + (c.unidad && c.unidad.toLowerCase() !== 'ud' ? ' · ' + c.unidad : '') : c.unidad}</div>
                    <Boton variante="secundario" className="ml-auto !px-3 !py-1.5 text-xs" onClick={() => alElegir(c)}>Elegir</Boton>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
      {alCrear && (
        <button type="button" onClick={alCrear} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-azul-600 hover:underline"><PlusCircle className="size-4" /> ¿No está? Crear un servicio nuevo</button>
      )}
      {esProducto && !anadiendo && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={() => setAnadiendo(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-azul-600 hover:underline"><PlusCircle className="size-4" /> ¿No está? Añadir un producto (de Obramat u otro proveedor)</button>
          <a href={`https://www.google.com/search?q=${encodeURIComponent('site:obramat.es ' + (texto.trim() || inicial))}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-gris-500 hover:text-azul-600 hover:underline"><Search className="size-3.5" /> Buscarlo en obramat.es (se abre en otra pestaña)</a>
        </div>
      )}
      {esProducto && anadiendo && <FormProductoNuevo inicial={texto.trim() || inicial} proveedores={nombresProv} alCerrar={() => setAnadiendo(false)} alGuardar={(c) => { setAnadiendo(false); alElegir(c) }} />}
    </div>
  )
}

/** Arriba del presupuesto: cuántas líneas faltan por revisar y un botón para ir a la siguiente. Cuando no queda ninguna: «Todo revisado». */
function PorRevisar({ lineas }: { lineas: Linea[] }) {
  const faltan = lineas.filter((l) => l.estado === 'REVISION')
  if (faltan.length === 0) {
    return lineas.some((l) => l.manual && /^Revisado por /.test(l.aviso ?? ''))
      ? <div className="mt-3 flex items-center gap-2 rounded-xl border border-verde/30 bg-verde-50 px-4 py-2.5 text-sm font-semibold text-verde"><CheckCircle2 className="size-4" /> Todo revisado: no queda ninguna línea por revisar.</div>
      : null
  }
  const ir = () => document.getElementById('linea-' + faltan[0].id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amarillo-300 bg-amarillo-100/60 px-4 py-2.5 text-sm">
      <AlertTriangle className="size-4 shrink-0 text-amarillo-600" />
      <span className="min-w-0 flex-1 font-semibold text-tinta">{faltan.length === 1 ? 'Falta 1 línea por revisar' : `Faltan ${faltan.length} líneas por revisar`}</span>
      <Boton variante="secundario" className="!px-3 !py-1.5 text-xs" onClick={ir}>Ir a la siguiente</Boton>
    </div>
  )
}

type Revision = { resumen: string; comprobar: string[]; sugerencia: string; aviso: string | null; confianza: number | null }

/** Revisar una línea «Revisar» paso a paso: por qué, qué comprobar (se marca) y, cuando está todo comprobado, darla por buena dejando apuntado quién y cuándo. */
function RevisarLinea({ l, alCerrar }: { l: Linea; alCerrar: () => void }) {
  const { id } = useParams()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['revision', id, l.id, l.referencia_id, l.cantidad, l.aviso],
    staleTime: Infinity, retry: false,
    queryFn: () => api<Revision>(`presupuestos/${id}/lineas/${l.id}/revision`),
  })
  const [marcadas, setMarcadas] = useState<boolean[]>([])
  const [nota, setNota] = useState('')
  const lista = q.data?.comprobar ?? []
  const todas = lista.length > 0 && lista.every((_, i) => marcadas[i])
  const resolver = useMutation({
    mutationFn: () => api<{ presupuesto: Presupuesto }>(`presupuestos/${id}/lineas/${l.id}/resolver`, { metodo: 'POST', cuerpo: { nota, comprobado: lista.filter((_, i) => marcadas[i]) } }),
    onSuccess: (r) => { qc.setQueryData(['presupuesto', id], r); qc.invalidateQueries({ queryKey: ['presupuestos'] }); toast.success('Línea revisada y dada por buena.'); alCerrar() },
    onError: (e) => toast.error((e as Error).message),
  })
  return (
    <div className="mt-3 rounded-xl border border-amarillo-300 bg-amarillo-100/40 p-3 sm:ml-12">
      <div className="flex items-start justify-between gap-2">
        <div className="font-display text-sm font-bold">Revisar esta línea</div>
        <button type="button" onClick={alCerrar} className="text-gris-400 hover:text-tinta" aria-label="Cerrar"><X className="size-4" /></button>
      </div>
      {q.isLoading && <Cargando texto="Preparando qué hay que comprobar…" />}
      {q.error && <div className="mt-2"><Aviso>{(q.error as Error).message}</Aviso></div>}
      {q.data && (
        <>
          <p className="mt-2 text-sm"><span className="font-semibold">Por qué está en «Revisar»:</span> {q.data.resumen}{q.data.confianza !== null && <span className="text-gris-500"> (el sistema está seguro al {Math.round(q.data.confianza)} %)</span>}</p>
          <div className="mt-3 text-[11px] font-bold uppercase tracking-wide text-gris-500">Qué comprobar</div>
          <ul className="mt-1 space-y-1.5">
            {lista.map((c, i) => (
              <li key={c}>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-white px-3 py-2 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-azul-500" checked={!!marcadas[i]} onChange={(e) => setMarcadas((m) => { const n = [...m]; n[i] = e.target.checked; return n })} />
                  <span className={marcadas[i] ? 'text-gris-500 line-through' : ''}>{c}</span>
                </label>
              </li>
            ))}
          </ul>
          {q.data.sugerencia && <p className="mt-2 text-xs text-gris-600"><span className="font-semibold">Si algo no cuadra:</span> {q.data.sugerencia} Los botones de arriba («Editar», «Cambiar producto», «Descartar») sirven para eso.</p>}
          <label className="mt-3 block text-xs font-semibold text-gris-600" htmlFor={'nota-' + l.id}>Nota (opcional): qué has comprobado o decidido</label>
          <textarea id={'nota-' + l.id} rows={2} className={entradaClase + ' !py-2 text-sm'} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: he medido el hueco y cabe" maxLength={300} />
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            {!todas && <span className="text-xs text-gris-500">Marca todo lo que has comprobado para poder darla por buena.</span>}
            <Boton type="button" icono={<CheckCircle2 className="size-4" />} className="!px-4 !py-2 text-sm" disabled={!todas} cargando={resolver.isPending} onClick={() => resolver.mutate()}>Todo comprobado: dar por buena</Boton>
          </div>
        </>
      )}
    </div>
  )
}

type Equivalentes = { origen: Candidato; proveedor: string; consultas: string[]; resultados: (Candidato & { aproximado?: boolean; consulta?: string })[]; buscar_web: string }

/** «Mismo en otro proveedor»: busca el equivalente del producto de la línea en otro proveedor (caja de Novelec → cuadro de Obramat…). */
function EquivalenteEn({ productoId, proveedorActual, concepto, alElegir, alCerrar }: { productoId: number; proveedorActual: string; concepto: string; alElegir: (c: Candidato) => void; alCerrar: () => void }) {
  const provs = useQuery({ queryKey: ['proveedores'], staleTime: 300_000, queryFn: () => api<{ proveedores: Proveedor[] }>('proveedores') })
  const otros = (provs.data?.proveedores ?? []).filter((x) => x.utiles > 0 && x.proveedor.toLowerCase() !== proveedorActual.toLowerCase()).map((x) => x.proveedor)
  const [elegido, setElegido] = useState('')
  const destino = elegido || otros.find((n) => n === 'OBRAMAT') || otros[0] || ''
  const [anadiendo, setAnadiendo] = useState(false)
  const q = useQuery({
    queryKey: ['equivalentes', productoId, destino],
    enabled: destino !== '', staleTime: 120_000, retry: false,
    queryFn: () => api<Equivalentes>(`productos/${productoId}/equivalentes?proveedor=${encodeURIComponent(destino)}`),
  })
  const exactos = (q.data?.resultados ?? []).filter((r) => !r.aproximado)
  const parecidos = (q.data?.resultados ?? []).filter((r) => r.aproximado)
  const fila = (c: Candidato) => (
    <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
      <Foto src={c.imagen} alt={c.nombre} className="size-12" relleno={<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-dashed border-gris-200 text-gris-300" title="Sin foto"><Package className="size-5" /></div>} />
      <div className="min-w-0 basis-[10rem] [overflow-wrap:anywhere] sm:basis-0 sm:flex-1">
        <div className="text-sm font-medium leading-snug">{c.nombre}</div>
        <div className="text-xs text-gris-400">{[c.proveedor, c.codigo].filter(Boolean).join(' · ')}</div>
        <MarcaProducto c={c} />
        {c.fuente === 'producto' && c.descripcion && <p className="mt-0.5 text-xs text-gris-500 [overflow-wrap:anywhere]">{c.descripcion}</p>}
        <PrecioDelDia c={c} />
      </div>
      <div className="cifras shrink-0 text-right text-xs text-gris-600"><div className="font-semibold text-tinta">{eur(c.precio)}</div>{(c.iva_incluido ? 'con IVA' : 'sin IVA') + (c.unidad && c.unidad.toLowerCase() !== 'ud' ? ' · ' + c.unidad : '')}</div>
      <Boton variante="secundario" className="ml-auto !px-3 !py-1.5 text-xs" onClick={() => alElegir(c)}>Elegir</Boton>
    </li>
  )
  return (
    <div className="mt-3 rounded-xl border border-azul-100 bg-azul-50/40 p-3 sm:ml-12">
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-semibold">El mismo producto en otro proveedor</div>
        <button type="button" onClick={alCerrar} className="text-gris-400 hover:text-tinta" aria-label="Cerrar"><X className="size-4" /></button>
      </div>
      {otros.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Buscar en">
          <span className="text-xs font-semibold text-gris-500">Buscar en:</span>
          {otros.map((n) => <button key={n} type="button" onClick={() => setElegido(n)} aria-pressed={destino === n} className={clsx('rounded-full border px-3 py-1 text-xs font-semibold transition', destino === n ? 'border-azul-500 bg-azul-500 text-white' : 'border-gris-200 bg-white text-gris-600 hover:border-azul-300')}>{n}</button>)}
        </div>
      )}
      {provs.isLoading && <Cargando />}
      {q.isFetching && <Cargando texto={`Buscando el equivalente en ${destino}…`} />}
      {q.error && <div className="mt-2"><Aviso>{(q.error as Error).message}</Aviso></div>}
      {q.data && !q.isFetching && (
        <>
          {exactos.length > 0 && <ul className="mt-2 divide-y divide-gris-100 rounded-lg bg-white">{exactos.map(fila)}</ul>}
          {parecidos.length > 0 && (
            <>
              <div className="mt-2 text-[11px] font-bold uppercase tracking-wide text-gris-500">Parecidos · comprueba que sirven (medidas, marca…)</div>
              <ul className="mt-1 divide-y divide-gris-100 rounded-lg bg-white">{parecidos.map(fila)}</ul>
            </>
          )}
          {q.data.resultados.length === 0 && <p className="mt-2 text-sm text-gris-600">No hay nada parecido de {destino} en la base. Búscalo en su web y añádelo aquí con los datos.</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href={`https://www.google.com/search?q=${encodeURIComponent('site:obramat.es ' + q.data.buscar_web)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-azul-600 hover:underline"><Search className="size-3.5" /> Buscar «{q.data.buscar_web}» en obramat.es (otra pestaña)</a>
            {!anadiendo && <button type="button" onClick={() => setAnadiendo(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-azul-600 hover:underline"><PlusCircle className="size-3.5" /> Añadir el producto que he encontrado</button>}
          </div>
          {anadiendo && <FormProductoNuevo inicial={q.data.buscar_web || concepto} proveedores={otros} alCerrar={() => setAnadiendo(false)} alGuardar={(c) => { setAnadiendo(false); alElegir(c) }} />}
        </>
      )}
    </div>
  )
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
/** «2026-10-18» → «18 oct 2026». */
function soloFecha(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  return m ? `${Number(m[3])} ${MESES_CORTOS[Number(m[2]) - 1]} ${m[1]}` : s
}

/** La marca del producto («Marca: Schneider»; si se ha leído del nombre, lo dice) y la forma de ponerla o corregirla. */
function MarcaProducto({ c }: { c: Candidato }) {
  const qc = useQueryClient()
  const [abierto, setAbierto] = useState(false)
  const [marca, setMarca] = useState(c.marca && !c.marca_deducida ? c.marca : '')
  const guardar = useMutation({
    mutationFn: () => api('productos/' + c.id + '/marca', { metodo: 'PUT', cuerpo: { marca } }),
    onSuccess: () => { toast.success(marca.trim() ? 'Marca guardada.' : 'Marca quitada.'); setAbierto(false); qc.invalidateQueries({ queryKey: ['catalogo'] }); qc.invalidateQueries({ queryKey: ['equivalentes'] }) },
    onError: (e) => toast.error((e as Error).message),
  })
  if (c.fuente !== 'producto') return null
  return (
    <div className="mt-0.5 text-xs">
      {c.marca
        ? <span className="font-semibold text-tinta">Marca: {c.marca}{c.marca_deducida && <span className="font-normal text-gris-400"> (por el nombre)</span>}</span>
        : <span className="text-gris-400">Marca: sin indicar</span>}
      <span className="text-gris-400"> · </span>
      <button type="button" onClick={() => setAbierto((v) => !v)} className="font-semibold text-azul-600 hover:underline">{abierto ? 'Cerrar' : c.marca && !c.marca_deducida ? 'Cambiar la marca' : 'Poner marca'}</button>
      {abierto && (
        <form className="mt-1.5 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
          <input className={entradaClase + ' !w-48 !py-1.5'} value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Ej.: Schneider" aria-label="Marca" maxLength={100} />
          <Boton type="submit" className="!px-3 !py-1.5 text-xs" cargando={guardar.isPending}>Guardar</Boton>
        </form>
      )}
    </div>
  )
}

/** «No es correcto»: se explica qué está mal y la IA vuelve a interpretar el pedido con esa corrección. */
function NoEsCorrecto({ ocupado, alEnviar }: { ocupado: boolean; alEnviar: (texto: string) => void }) {
  const [abierto, setAbierto] = useState(false)
  const [t, setT] = useState('')
  if (!abierto) return <Boton type="button" variante="secundario" className="!px-3 !py-1.5 text-xs" icono={<X className="size-3.5" />} onClick={() => setAbierto(true)}>No es correcto</Boton>
  return (
    <form className="flex w-full flex-col gap-2 pt-1 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { alEnviar(t.trim()); setT(''); setAbierto(false) } }}>
      <input autoFocus className={entradaClase + ' !py-2 text-sm'} value={t} onChange={(e) => setT(e.target.value)} placeholder="¿Qué está mal? Ej.: no es un termo, es una caldera de gas; y no hace falta cambiar el cuadro" aria-label="Qué está mal" />
      <div className="flex shrink-0 gap-2">
        <Boton type="submit" className="!px-4 !py-2 text-sm" cargando={ocupado} disabled={!t.trim()}>Corregir</Boton>
        <Boton type="button" variante="suave" className="!px-3 !py-2" onClick={() => setAbierto(false)} aria-label="Cancelar"><X className="size-4" /></Boton>
      </div>
    </form>
  )
}

/** El resumen de lo entendido: si es largo se enseña recortado (3 líneas) con «Leer todo», para que no tape las listas de material y servicios. */
function ResumenCorto({ texto }: { texto: string }) {
  const [todo, setTodo] = useState(false)
  const largo = texto.length > 260
  return (
    <div className="rounded-xl border-l-4 border-azul-200 bg-azul-50/50 px-4 py-3">
      <p className={clsx('whitespace-pre-line leading-relaxed text-gris-700', largo && !todo && 'line-clamp-3')}>{texto}</p>
      {largo && <button type="button" onClick={() => setTodo((v) => !v)} className="mt-1 text-xs font-semibold text-azul-600 hover:underline" aria-expanded={todo}>{todo ? 'Ver menos' : 'Leer todo'}</button>}
    </div>
  )
}

/** Desde cuándo vale el precio de un producto guardado, con aviso si es viejo, y la forma de ponerle el de hoy sin salir de aquí. */
function PrecioDelDia({ c }: { c: Candidato }) {
  const qc = useQueryClient()
  const [abierto, setAbierto] = useState(false)
  const [precio, setPrecio] = useState(String(c.precio).replace('.', ','))
  const [conIva, setConIva] = useState(!!c.iva_incluido)
  const guardar = useMutation({
    mutationFn: () => api('productos/' + c.id + '/precio', { metodo: 'PUT', cuerpo: { precio, iva_incluido: conIva } }),
    onSuccess: () => { toast.success('Precio guardado.'); setAbierto(false); qc.invalidateQueries({ queryKey: ['catalogo'] }) },
    onError: (e) => toast.error((e as Error).message),
  })
  const [verNombre, setVerNombre] = useState(false)
  const [nombre, setNombre] = useState(c.nombre)
  const guardarNombre = useMutation({
    mutationFn: () => api('productos/' + c.id + '/nombre', { metodo: 'PUT', cuerpo: { nombre } }),
    onSuccess: () => { toast.success('Nombre guardado.'); setVerNombre(false); qc.invalidateQueries({ queryKey: ['catalogo'] }); qc.invalidateQueries({ queryKey: ['equivalentes'] }) },
    onError: (e) => toast.error((e as Error).message),
  })
  const [verFoto, setVerFoto] = useState(false)
  const [enlace, setEnlace] = useState(c.imagen ?? '')
  const guardarFoto = useMutation({
    mutationFn: () => api('productos/' + c.id + '/foto', { metodo: 'PUT', cuerpo: { imagen: enlace } }),
    onSuccess: () => { toast.success(enlace.trim() ? 'Foto guardada.' : 'Foto quitada.'); setVerFoto(false); qc.invalidateQueries({ queryKey: ['catalogo'] }); qc.invalidateQueries({ queryKey: ['equivalentes'] }) },
    onError: (e) => toast.error((e as Error).message),
  })
  const dias = c.precio_fecha ? (Date.now() - new Date(c.precio_fecha).getTime()) / 86_400_000 : 0
  const viejo = dias > 45
  return (
    <div className="mt-0.5 text-xs">
      {c.precio_fecha && <span className={viejo ? 'text-amarillo-600' : 'text-gris-400'}>{viejo ? '⚠ ' : ''}Precio del {soloFecha(c.precio_fecha)}{viejo ? ': mira si sigue igual' : ''} · </span>}
      <button type="button" onClick={() => setAbierto((v) => !v)} className="font-semibold text-azul-600 hover:underline">{abierto ? 'Cerrar' : 'Poner el precio de hoy'}</button>
      <span className="text-gris-400"> · </span>
      <button type="button" onClick={() => setVerNombre((v) => !v)} className="font-semibold text-azul-600 hover:underline">{verNombre ? 'Cerrar nombre' : 'Editar nombre'}</button>
      <span className="text-gris-400"> · </span>
      <button type="button" onClick={() => setVerFoto((v) => !v)} className="font-semibold text-azul-600 hover:underline">{verFoto ? 'Cerrar foto' : c.imagen ? 'Cambiar la foto' : 'Poner foto'}</button>
      {verNombre && (
        <form className="mt-1.5 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); guardarNombre.mutate() }}>
          <input className={entradaClase + ' !min-w-0 !flex-1 !basis-72 !py-1.5'} value={nombre} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre del producto" maxLength={300} />
          <Boton type="submit" className="!px-3 !py-1.5 text-xs" cargando={guardarNombre.isPending} disabled={nombre.trim().length < 3 || nombre.trim() === c.nombre}>Guardar</Boton>
          <p className="basis-full text-gris-500">Es el nombre con el que se ve y se busca el producto en todo el sistema. El del catálogo original se conserva.</p>
        </form>
      )}
      {verFoto && (
        <form className="mt-1.5 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); guardarFoto.mutate() }}>
          <input className={entradaClase + ' !min-w-0 !flex-1 !basis-56 !py-1.5'} value={enlace} onChange={(e) => setEnlace(e.target.value)} placeholder="https://… (enlace de la imagen)" aria-label="Enlace de la foto" />
          <Boton type="submit" className="!px-3 !py-1.5 text-xs" cargando={guardarFoto.isPending} disabled={enlace.trim() === (c.imagen ?? '')}>Guardar</Boton>
          <p className="basis-full text-gris-500">En la web: clic derecho sobre la foto › «Copiar dirección de la imagen» y pégala aquí.</p>
        </form>
      )}
      {abierto && (
        <form className="mt-1.5 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
          <input className={entradaClase + ' !w-24 !py-1.5'} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} aria-label="Precio de hoy" />
          <label className="flex items-center gap-1 text-gris-600"><input type="checkbox" checked={conIva} onChange={(e) => setConIva(e.target.checked)} /> con IVA</label>
          <Boton type="submit" className="!px-3 !py-1.5 text-xs" cargando={guardar.isPending}>Guardar</Boton>
        </form>
      )}
    </div>
  )
}

/** Añadir a la base un producto que no está (por ejemplo de Obramat). Se puede pegar el texto de la web y se rellena solo. */
function FormProductoNuevo({ inicial, proveedores, alGuardar, alCerrar }: { inicial: string; proveedores: string[]; alGuardar: (c: Candidato) => void; alCerrar: () => void }) {
  const qc = useQueryClient()
  const [pegado, setPegado] = useState('')
  const [d, setD] = useState({ nombre: '', proveedor: 'OBRAMAT', referencia: '', precio: '', conIva: false, unidad: 'ud', url: '', imagen: '', marca: '', descripcion: '' })
  const campo = (k: keyof typeof d, v: string | boolean) => setD((x) => ({ ...x, [k]: v }))
  const leer = useMutation({
    mutationFn: () => api<{ nombre: string; precio: number | null; iva_incluido: boolean; unidad: string; referencia: string; url: string }>('productos/leer-texto', { metodo: 'POST', cuerpo: { texto: pegado } }),
    onSuccess: (r) => {
      setD((x) => ({ ...x, nombre: r.nombre || x.nombre, precio: r.precio != null ? String(r.precio).replace('.', ',') : x.precio, conIva: r.precio != null ? r.iva_incluido : x.conIva, unidad: r.unidad === 'M' ? 'm' : 'ud', referencia: r.referencia || x.referencia, url: r.url || x.url }))
      toast.success(r.precio != null ? 'Rellenado. Mira que los datos estén bien.' : 'He sacado el nombre, pero no veo el precio: escríbelo tú.')
    },
    onError: (e) => toast.error((e as Error).message),
  })
  const guardar = useMutation({
    mutationFn: () => api<{ producto: Candidato; creado: boolean }>('productos', { metodo: 'POST', cuerpo: { nombre: d.nombre, proveedor: d.proveedor, referencia: d.referencia, precio: d.precio, iva_incluido: d.conIva, unidad: d.unidad, url: d.url, imagen: d.imagen, marca: d.marca, descripcion: d.descripcion } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['proveedores'] }); qc.invalidateQueries({ queryKey: ['catalogo'] }); toast.success(r.creado ? 'Producto añadido.' : 'Ya estaba: le he puesto el precio nuevo.'); alGuardar({ ...r.producto, origen: 'catalogo' }) },
    onError: (e) => toast.error((e as Error).message),
  })
  const etiqueta = 'mb-1 block text-xs font-semibold text-gris-600'
  return (
    <form className="mt-3 rounded-xl border border-gris-200 bg-white p-3" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-display text-sm font-bold">Añadir un producto</h4>
        <button type="button" onClick={alCerrar} className="text-gris-400 hover:text-tinta" aria-label="Cerrar"><X className="size-4" /></button>
      </div>
      <label className={etiqueta + ' mt-2'} htmlFor="pn-pegado">Truco: copia el texto del producto en la web y pégalo aquí</label>
      <div className="flex gap-2">
        <textarea id="pn-pegado" rows={2} className={entradaClase + ' !py-2 text-xs'} value={pegado} onChange={(e) => setPegado(e.target.value)} placeholder="Nombre, precio, referencia…" />
        <Boton type="button" variante="secundario" className="self-start !px-3 !py-2 text-xs" disabled={pegado.trim().length < 5} cargando={leer.isPending} onClick={() => leer.mutate()}>Rellenar</Boton>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className={etiqueta} htmlFor="pn-nombre">Nombre</label><input id="pn-nombre" className={entradaClase + ' !py-2'} value={d.nombre} onChange={(e) => campo('nombre', e.target.value)} placeholder={inicial} /></div>
        <div><label className={etiqueta} htmlFor="pn-prov">Proveedor</label><input id="pn-prov" list="pn-provs" className={entradaClase + ' !py-2'} value={d.proveedor} onChange={(e) => campo('proveedor', e.target.value)} /><datalist id="pn-provs">{[...new Set(['OBRAMAT', ...proveedores])].map((n) => <option key={n} value={n} />)}</datalist></div>
        <div><label className={etiqueta} htmlFor="pn-marca">Marca</label><input id="pn-marca" className={entradaClase + ' !py-2'} value={d.marca} onChange={(e) => campo('marca', e.target.value)} placeholder="Ej.: Schneider" /></div>
        <div><label className={etiqueta} htmlFor="pn-ref">Referencia (si la tiene)</label><input id="pn-ref" className={entradaClase + ' !py-2'} value={d.referencia} onChange={(e) => campo('referencia', e.target.value)} /></div>
        <div>
          <label className={etiqueta} htmlFor="pn-precio">Precio</label>
          <div className="flex items-center gap-3">
            <input id="pn-precio" inputMode="decimal" className={entradaClase + ' !w-28 !py-2'} value={d.precio} onChange={(e) => campo('precio', e.target.value)} placeholder="5,81" />
            <label className="flex items-center gap-1 text-xs text-gris-600"><input type="radio" name="pn-iva" checked={!d.conIva} onChange={() => campo('conIva', false)} /> sin IVA</label>
            <label className="flex items-center gap-1 text-xs text-gris-600"><input type="radio" name="pn-iva" checked={d.conIva} onChange={() => campo('conIva', true)} /> con IVA</label>
          </div>
        </div>
        <div><label className={etiqueta} htmlFor="pn-ud">Se vende por</label><select id="pn-ud" className={entradaClase + ' !py-2'} value={d.unidad} onChange={(e) => campo('unidad', e.target.value)}><option value="ud">Unidad</option><option value="m">Metro</option></select></div>
        <div className="sm:col-span-2"><label className={etiqueta} htmlFor="pn-desc">Descripción (opcional): para qué sirve, medidas, detalles</label><textarea id="pn-desc" rows={2} maxLength={1000} className={entradaClase + ' !py-2'} value={d.descripcion} onChange={(e) => campo('descripcion', e.target.value)} placeholder="Ej.: Cuadro de superficie de 2 filas, para viviendas" /></div>
        <div className="sm:col-span-2"><label className={etiqueta} htmlFor="pn-img">Foto (opcional): enlace de la imagen</label><input id="pn-img" className={entradaClase + ' !py-2'} value={d.imagen} onChange={(e) => campo('imagen', e.target.value)} placeholder="https://…  (clic derecho en la foto › Copiar dirección de la imagen)" /></div>
        <div className="sm:col-span-2"><label className={etiqueta} htmlFor="pn-url">Enlace a la web (opcional)</label><input id="pn-url" className={entradaClase + ' !py-2'} value={d.url} onChange={(e) => campo('url', e.target.value)} placeholder="https://…" /></div>
      </div>
      <p className="mt-2 text-xs text-gris-500">Obramat enseña el precio «sin IVA» para profesionales: pon ese. Se guarda con la fecha de hoy.</p>
      <div className="mt-2 flex justify-end gap-2">
        <Boton type="button" variante="suave" className="!px-3 !py-2 text-sm" onClick={alCerrar}>Cancelar</Boton>
        <Boton type="submit" className="!px-4 !py-2 text-sm" cargando={guardar.isPending} disabled={d.nombre.trim().length < 3 || !d.precio.trim()}>Guardar y elegir</Boton>
      </div>
    </form>
  )
}

/** «Para qué sirve»: al pasar el cursor (o pulsar el ?) sale qué es esa línea y por qué está en este presupuesto. La escribe la IA la primera vez y se guarda. */
function AyudaLinea({ lineaId, producto, children }: { lineaId: number; producto: number | null; children: ReactNode }) {
  const { id } = useParams()
  const [abierta, setAbierta] = useState(false)
  const t = useRef<number | undefined>(undefined)
  const q = useQuery({
    queryKey: ['ayuda-linea', id, lineaId, producto],
    enabled: abierta, staleTime: Infinity, retry: false,
    queryFn: () => api<{ sirve: string; aqui: string }>(`presupuestos/${id}/lineas/${lineaId}/ayuda`),
  })
  const abrir = () => { window.clearTimeout(t.current); t.current = window.setTimeout(() => setAbierta(true), 350) }
  const cerrar = () => { window.clearTimeout(t.current); t.current = window.setTimeout(() => setAbierta(false), 150) }
  const quedarse = () => window.clearTimeout(t.current)
  return (
    <span className="relative" onMouseEnter={abrir} onMouseLeave={cerrar} onKeyDown={(e) => { if (e.key === 'Escape') setAbierta(false) }}>
      {children}
      <button type="button" aria-label="Para qué sirve" aria-expanded={abierta} onClick={() => { window.clearTimeout(t.current); setAbierta((v) => !v) }}
        className="ml-1.5 inline-grid size-5 translate-y-0.5 place-items-center rounded-full text-gris-400 transition hover:bg-azul-50 hover:text-azul-600 focus-visible:text-azul-600"><HelpCircle className="size-4" /></button>
      {abierta && (
        <span role="tooltip" onMouseEnter={quedarse} onMouseLeave={cerrar} className="absolute left-0 top-full z-30 mt-1.5 block w-80 max-w-[85vw] rounded-xl border border-gris-200 bg-white p-3 text-left text-sm font-normal leading-snug text-tinta shadow-lg">
          {q.isLoading && <span className="block text-gris-500">Pensando para qué sirve…</span>}
          {q.error && <span className="block text-gris-500">{(q.error as Error).message}</span>}
          {q.data && (
            <>
              <span className="block text-[11px] font-bold uppercase tracking-wide text-azul-600">Para qué sirve</span>
              <span className="block">{q.data.sirve}</span>
              {q.data.aqui && <><span className="mt-2 block text-[11px] font-bold uppercase tracking-wide text-azul-600">En este presupuesto</span><span className="block">{q.data.aqui}</span></>}
            </>
          )}
        </span>
      )}
    </span>
  )
}

/** Lo que ya se sabe del servicio que falta (lo pedido), para no tener que escribirlo otra vez al crearlo. */
function datosDeServicioNuevo(l: Linea, req?: Requerimiento): Partial<ServicioBase> {
  const nombre = l.concepto.trim()
  return {
    nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1),
    unidad: l.unidad && l.unidad !== 'servicio' ? l.unidad : req?.unidad ?? 'ud',
    linea: req?.area && req.area in LINEAS_SERVICIO ? req.area : 'GEN',
    palabras_clave: [req?.busqueda, ...(req?.sinonimos ?? [])].filter(Boolean).join('|'),
    descripcion: req?.detalles ?? '',
  }
}

/** Las otras opciones que ha considerado el sistema para esa línea (otra marca, gama, curva, precio…): se cambia con un clic. */
function OtrasOpciones({ l, alElegir }: { l: Linea; alElegir: (a: Alternativa) => void }) {
  const [abierto, setAbierto] = useState(l.estado === 'REVISION' || l.estado === 'PRODUCTO_NO_ENCONTRADO' || l.estado === 'SERVICIO_NO_ENCONTRADO')
  return (
    <div className="mt-3">
      <button type="button" onClick={() => setAbierto(!abierto)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-azul-600 hover:underline">
        <ChevronDown className={clsx('size-3.5 transition-transform', abierto && 'rotate-180')} /> Otras opciones ({(l.alternativas ?? []).length})
      </button>
      {abierto && (
        <ul className="mt-2 divide-y divide-gris-100 overflow-hidden rounded-xl border border-gris-200 bg-white">
          {(l.alternativas ?? []).map((a) => {
            const dif = a.precio_unitario - l.precio_unitario
            return (
              <li key={a.fuente + a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                <Foto src={a.imagen} alt={a.nombre} className="size-12" />
                <div className="min-w-0 basis-[10rem] [overflow-wrap:anywhere] sm:basis-0 sm:flex-1">
                  <div className="text-sm font-medium leading-snug">{a.nombre}</div>
                  <div className="text-xs text-gris-400">{[a.proveedor ?? 'Base maestra', a.codigo].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="cifras shrink-0 text-right text-xs">
                  <div className="font-semibold text-tinta">{eur(a.precio_unitario)}</div>
                  {l.precio_unitario > 0 && Math.abs(dif) >= 0.005 && <div className={dif > 0 ? 'text-rojo' : 'text-verde'}>{dif > 0 ? '+' : '−'}{eur(Math.abs(dif))}</div>}
                </div>
                <Boton variante="secundario" className="ml-auto !px-3 !py-1.5 text-xs" onClick={() => alElegir(a)}>Elegir</Boton>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function FilaLinea({ l, req, esAdmin, alCambiar, alFijar, guardando, seleccion }: { l: Linea; req?: Requerimiento; esAdmin: boolean; alCambiar: (c: Record<string, unknown>) => void; alFijar?: () => void; guardando: boolean; seleccion?: { marcada: boolean; alMarcar: () => void } }) {
  const [editando, setEditando] = useState(false)
  const [cambiando, setCambiando] = useState(false)
  const [equivalente, setEquivalente] = useState(false)
  const [revisando, setRevisando] = useState(false)
  const [creando, setCreando] = useState(false)
  const [cant, setCant] = useState(String(l.cantidad))
  const [precio, setPrecio] = useState(String(l.precio_unitario))
  const [unidad, setUnidad] = useState(l.unidad ?? '')
  const [enCatalogo, setEnCatalogo] = useState(false)
  const descartada = l.estado === 'DESCARTADO'
  const sinPrecio = l.estado === 'SERVICIO_NO_ENCONTRADO' || l.estado === 'PRODUCTO_NO_ENCONTRADO'
  const buscadorFijo = l.tipo === 'PRODUCTO' && l.estado === 'PRODUCTO_NO_ENCONTRADO'   // material sin encontrar: el buscador va ya abierto
  const numero = (s: string) => Number(s.replace(',', '.'))

  function guardar() {
    const c = numero(cant), pr = numero(precio)
    if (!(c > 0)) return toast.error('La cantidad tiene que ser mayor que 0.')
    if (!(pr >= 0)) return toast.error('El precio no es válido.')
    const cambios: Record<string, unknown> = {}
    if (c !== l.cantidad) cambios.cantidad = c
    if (pr !== l.precio_unitario) cambios.precio_unitario = pr
    if (unidad.trim() && unidad.trim() !== (l.unidad ?? '')) {
      cambios.unidad = unidad.trim()
      if (enCatalogo && l.tipo === 'PRODUCTO' && l.referencia_id) {
        api(`productos/${l.referencia_id}`, { metodo: 'PATCH', cuerpo: { unidad: unidad.trim() } })
          .then(() => toast.success(`Catálogo corregido: este producto ahora es «${unidad.trim()}»`))
          .catch((e) => toast.error(e instanceof Error ? e.message : 'No se ha podido corregir el catálogo.'))
      }
    }
    setEditando(false)
    if (Object.keys(cambios).length) alCambiar(cambios)
  }

  return (
    <motion.div layout id={'linea-' + l.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      className={clsx('scroll-mt-24 rounded-2xl border bg-white p-4 shadow-tarjeta transition sm:p-5', descartada ? 'border-gris-200 opacity-60' : sinPrecio || l.estado === 'DATO_PENDIENTE' ? 'border-amarillo-300' : 'border-gris-200/80', guardando && 'animate-pulse')}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        {seleccion && <input type="checkbox" className="mt-2.5 size-5 shrink-0 accent-azul-500" checked={seleccion.marcada} onChange={seleccion.alMarcar} aria-label={'Elegir ' + l.concepto} />}
        <Foto src={l.imagen} alt={l.concepto} className="size-14 sm:size-16" relleno={
          <div className={clsx('mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl', l.tipo === 'PRODUCTO' ? 'bg-azul-50 text-azul-600' : 'bg-amarillo-100 text-amarillo-600')}>
            {l.tipo === 'PRODUCTO' ? <Package className="size-[18px]" /> : <Wrench className="size-[18px]" />}
          </div>} />
        <div className="min-w-0 flex-1 basis-[14rem] [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-2">
            <AyudaLinea lineaId={l.id} producto={l.referencia_id ?? null}><span className={clsx('font-semibold leading-snug', descartada && 'line-through')}>{l.concepto}</span></AyudaLinea>
            <EstadoLineaChip estado={l.estado} />
            {!editando && (
              <div className="ml-auto text-right sm:hidden">
                <div className="cifras font-display text-base font-extrabold">{sinPrecio ? '—' : eur(l.importe)}</div>
                <div className="cifras text-[11px] text-gris-500">{cantidad(l.cantidad)} {l.unidad} × {eur(l.precio_unitario)}</div>
              </div>
            )}
          </div>
          <div className="mt-1 text-xs text-gris-400">{[l.tipo === 'PRODUCTO' ? 'Material' : 'Servicio', l.codigo, l.fuente].filter(Boolean).join(' · ')}</div>
          {l.descripcion && (l.tipo === 'PRODUCTO' || l.fuente === 'MANUAL') && <p className="mt-1 line-clamp-2 text-xs text-gris-500 [overflow-wrap:anywhere]">{l.descripcion}</p>}
          {l.aviso && <p className="mt-2 flex gap-1.5 text-sm text-amarillo-600"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{l.aviso}</p>}
          {sinPrecio && <p className="mt-2 text-xs text-gris-500">No hemos encontrado un precio para esto. Elige una de las «Otras opciones», busca otro con «Cambiar», o pon tú el precio en «Poner datos».</p>}
          {l.manual && l.requerimiento_id !== null && (
            <p className="mt-2 text-xs text-gris-500">Decidida por ti: «Recalcular» no la toca. <button type="button" onClick={() => alCambiar({ liberar: true })} className="font-semibold text-azul-600 hover:underline">Que se recalcule</button></p>
          )}
          {l.regla && !descartada && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-azul-50 px-2.5 py-1 text-[11px] font-semibold text-azul-700" title="La IA se apoyó en esta regla de la empresa para elegir esta línea"><ScrollText className="size-3" /> Regla aplicada: {l.regla}</p>
          )}
          {l.confianza !== null && l.confianza > 0 && (
            <div className="mt-2 flex items-center gap-2 text-xs text-gris-400">
              <div className="h-1 w-20 overflow-hidden rounded-full bg-gris-100"><div className={clsx('h-full rounded-full', l.confianza >= 85 ? 'bg-verde' : 'bg-amarillo-400')} style={{ width: l.confianza + '%' }} /></div>
              Coincidencia {Math.round(l.confianza)} %
            </div>
          )}
          {!descartada && (l.alternativas ?? []).length > 0 && !editando && <OtrasOpciones l={l} alElegir={(a) => alCambiar({ elegir: { fuente: a.fuente, id: a.id } })} />}
        </div>
        {!editando && (
          <div className="ml-auto hidden shrink-0 text-right sm:block">
            <div className="cifras font-display text-lg font-extrabold">{sinPrecio ? '—' : eur(l.importe)}</div>
            <div className="cifras text-xs text-gris-500">{cantidad(l.cantidad)} {l.unidad} × {eur(l.precio_unitario)}</div>
          </div>
        )}
      </div>

      {editando ? (
        <div className="mt-4 grid gap-3 rounded-xl bg-gris-50 p-3 sm:grid-cols-[1fr_5rem_1fr_auto] sm:items-end">
          <label className="text-xs font-semibold text-gris-600">Cantidad<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} /></label>
          <label className="text-xs font-semibold text-gris-600">Unidad<input className={entradaClase + ' mt-1 !py-2'} list="unidades" maxLength={20} value={unidad} onChange={(e) => setUnidad(e.target.value)} /><datalist id="unidades">{['ud', 'm', 'm²', 'rollo', 'caja', 'h'].map((u) => <option key={u} value={u} />)}</datalist></label>
          <label className="text-xs font-semibold text-gris-600">Precio unitario (€, sin IVA)<input className={entradaClase + ' mt-1 !py-2'} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} /></label>
          <div className="grid gap-2">
            {esAdmin && l.tipo === 'PRODUCTO' && l.referencia_id && unidad.trim() !== (l.unidad ?? '') && (
              <label className="flex items-center gap-2 text-xs text-gris-600"><input type="checkbox" checked={enCatalogo} onChange={(e) => setEnCatalogo(e.target.checked)} /> Corregirla también en el catálogo</label>
            )}
            <div className="flex gap-2"><Boton className="!px-4 !py-2 text-sm" icono={<Check className="size-4" />} onClick={guardar}>Guardar</Boton><Boton variante="suave" className="!px-3 !py-2" onClick={() => setEditando(false)} aria-label="Cancelar"><X className="size-4" /></Boton></div></div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-1.5 sm:pl-12">
          {l.estado === 'REVISION' && !descartada && <Boton variante="principal" className="!px-3 !py-1.5 text-xs" icono={<ClipboardCheck className="size-3.5" />} onClick={() => setRevisando(!revisando)}>{revisando ? 'Cerrar la revisión' : 'Revisar esta línea'}</Boton>}
          {l.estado !== 'ACEPTADO' && l.estado !== 'REVISION' && !descartada && !sinPrecio && l.estado !== 'DATO_PENDIENTE' && <Boton variante="secundario" className="!px-3 !py-1.5 text-xs" icono={<CheckCircle2 className="size-3.5" />} onClick={() => alCambiar({ estado: 'ACEPTADO' })}>Dar por buena</Boton>}
          <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Pencil className="size-3.5" />} onClick={() => { setCant(String(l.cantidad)); setPrecio(String(l.precio_unitario)); setUnidad(l.unidad ?? ''); setEditando(true) }}>{sinPrecio || l.estado === 'DATO_PENDIENTE' ? 'Poner datos' : 'Editar'}</Boton>
          {l.estado === 'SERVICIO_NO_ENCONTRADO' && esAdmin && <Boton variante="secundario" className="!px-3 !py-1.5 text-xs" icono={<PlusCircle className="size-3.5" />} onClick={() => setCreando(true)}>Crear este servicio</Boton>}
          {!descartada && !buscadorFijo && <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Repeat2 className="size-3.5" />} onClick={() => setCambiando(!cambiando)}>Cambiar {l.tipo === 'PRODUCTO' ? 'producto' : 'servicio'}</Boton>}
          {!descartada && l.tipo === 'PRODUCTO' && l.referencia_id && <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<ArrowLeftRight className="size-3.5" />} onClick={() => setEquivalente(!equivalente)}>Mismo en otro proveedor</Boton>}
          {esAdmin && !descartada && !sinPrecio && l.estado !== 'DATO_PENDIENTE' && <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Pin className="size-3.5" />} onClick={() => alFijar?.()}>Usar siempre este</Boton>}
          {descartada
            ? <Boton variante="suave" className="!px-3 !py-1.5 text-xs" icono={<Undo2 className="size-3.5" />} onClick={() => alCambiar({ estado: 'REVISION' })}>Recuperar</Boton>
            : <Boton variante="suave" className="!px-3 !py-1.5 text-xs hover:!text-rojo" icono={<Trash2 className="size-3.5" />} onClick={() => alCambiar({ estado: 'DESCARTADO' })}>Descartar</Boton>}
        </div>
      )}
      {revisando && l.estado === 'REVISION' && !editando && <RevisarLinea l={l} alCerrar={() => setRevisando(false)} />}
      {equivalente && !editando && l.referencia_id && (
        <EquivalenteEn productoId={l.referencia_id} proveedorActual={l.fuente ?? ''} concepto={l.concepto} alCerrar={() => setEquivalente(false)} alElegir={(c) => { setEquivalente(false); alCambiar({ elegir: { fuente: c.fuente, id: c.id } }) }} />
      )}
      {(cambiando || buscadorFijo) && !editando && (
        <BuscadorElemento tipo={l.tipo} inicial={req?.busqueda || req?.concepto || l.concepto} autoBuscar={!buscadorFijo} sinCerrar={buscadorFijo} alCerrar={() => setCambiando(false)} alElegir={(c) => { setCambiando(false); alCambiar({ elegir: { fuente: c.fuente, id: c.id } }) }}
          alCrear={l.tipo === 'SERVICIO' && esAdmin ? () => { setCambiando(false); setCreando(true) } : undefined} />
      )}
      {/* Si el servicio no existe, se crea aquí mismo y se pone en la línea */}
      <AnimatePresence>
        {creando && <FormServicio servicio={null} inicial={datosDeServicioNuevo(l, req)} alCerrar={() => setCreando(false)} alGuardar={(s) => { setCreando(false); alCambiar({ elegir: { fuente: 'servicio', id: s.id } }) }} />}
      </AnimatePresence>
    </motion.div>
  )
}

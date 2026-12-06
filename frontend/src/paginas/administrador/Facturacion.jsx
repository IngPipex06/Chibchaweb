import { useState } from 'react'
import { facturacion, pagos } from '../../api/servicios.js'
import { useSesion } from '../../api/sesion.js'
import { avisoDeError, avisoInfo, avisoOk } from '../../componentes/avisos.js'
import Dialogo from '../../componentes/Dialogo.jsx'
import { cantidad, fecha, monto } from '../../componentes/formato.js'
import Formulario from '../../componentes/Formulario.jsx'
import { useEnvio, useFormulario } from '../../componentes/ganchos.js'
import { Aviso, Ficha, Pagina, Resumen, Tarjeta } from '../../componentes/Interfaz.jsx'
import { PERMISOS } from '../../componentes/valores.js'

const CAMPOS_PERIODO = [{ nombre: 'período', etiqueta: 'Período', tipo: 'mes', obligatorio: true, formato: 'periodo', marcador: 'AAAA-MM', completo: true }]

// Primero se elige el período; el sistema muestra los titulares con servicios por facturar en él.
export default function Facturacion() {
  const { perfil } = useSesion()
  const permisos = perfil.permisos ?? []
  const puedeCobrar = permisos.includes(PERMISOS.cobros)
  const formularioPeriodo = useFormulario()
  const formulario = useFormulario()
  const [ocupado, ejecutar] = useEnvio()
  const [aviso, setAviso] = useState(null)
  const [consulta, setConsulta] = useState(null)
  const [factura, setFactura] = useState(null)
  const [cobros, setCobros] = useState(null)
  const [dialogo, setDialogo] = useState(null)

  const titulares = (consulta?.titulares ?? []).map((t) => ({ valor: String(t.id), id: t.id, etiqueta: `${t.tipo} · ${t.nombre} (${monto(t.total)})` }))
  const campos = [{ nombre: 'titularId', etiqueta: 'Titular', tipo: 'seleccion', obligatorio: true, completo: true, marcador: 'Seleccione un titular', opciones: titulares }]

  // Sin titulares por facturar el backend responde 404 y se informa.
  const cargarTitulares = async (período) => {
    try {
      const { datos } = await facturacion.titulares(período)
      setConsulta({ período, titulares: datos ?? [] })
      return true
    } catch (error) {
      setConsulta(null)
      if (error.estado === 404) setAviso(avisoInfo('Sin titulares por facturar', error.message))
      else {
        formularioPeriodo.marcarError(error)
        setAviso(avisoDeError(error))
      }
      return false
    }
  }

  const consultar = () =>
    ejecutar('titulares', async () => {
      if (!formularioPeriodo.validar(CAMPOS_PERIODO)) return
      setFactura(null)
      formulario.reiniciar()
      if (await cargarTitulares(formularioPeriodo.valores.período)) setAviso(null)
    })

  const generar = () =>
    ejecutar('factura', async () => {
      if (!formulario.validar(campos)) return
      const titular = titulares.find((t) => t.valor === formulario.valores.titularId)
      try {
        const { datos } = await facturacion.generarFactura(titular.id, consulta.período)
        setAviso(avisoOk(`Factura ${datos?.número ?? ''} generada`, `${titular.etiqueta}, período ${consulta.período}.`))
        setFactura({ ...datos, titular: titular.etiqueta })
        formulario.reiniciar()
        await cargarTitulares(consulta.período)
      } catch (error) {
        formulario.marcarError(error)
        setAviso(avisoDeError(error))
      }
    })

  const ejecutarCobros = () =>
    ejecutar('cobros', async () => {
      try {
        const { datos } = await pagos.ejecutarCobros()
        const r = datos ?? {}
        setAviso(avisoOk('Cobros ejecutados', `${cantidad(r.exitosos)} exitosos, ${cantidad(r.fallidos)} fallidos y ${cantidad(r.sinMedioDePago)} sin medio de pago.`))
        setCobros(r)
      } catch (error) {
        setAviso(avisoDeError(error))
      }
    })

  const cargos = factura?.cargos ?? {}

  return (
    <Pagina antetitulo="Administrador" titulo="Facturación y cobros" aviso={aviso} alCerrarAviso={() => setAviso(null)}>
      <Tarjeta mitad titulo="Generar factura" nota="Elija el período para ver los titulares con servicios por facturar.">
        <Formulario campos={CAMPOS_PERIODO} formulario={formularioPeriodo} alEnviar={consultar} enviando={ocupado.has('titulares')} textoEnviar="Consultar titulares" textoEnviando="Consultando…" />
        {consulta && (
          <Formulario campos={campos} formulario={formulario} alEnviar={generar} enviando={ocupado.has('factura')} textoEnviar="Generar factura" textoEnviando="Generando…" />
        )}
      </Tarjeta>
      {puedeCobrar && (
        <Tarjeta
          mitad
          titulo="Ejecutar cobros"
          nota="Recorre los cobros pendientes con el medio de pago de cada titular y muestra cuántos resultaron exitosos, fallidos o sin medio de pago."
        >
          <div className="acciones">
            <button
              type="button"
              className="boton boton-primario"
              disabled={ocupado.has('cobros')}
              onClick={() => setDialogo({ titulo: 'Ejecutar cobros', texto: 'Se procesarán todos los cobros pendientes.', textoConfirmar: 'Ejecutar', alConfirmar: () => { setDialogo(null); ejecutarCobros() } })}
            >
              {ocupado.has('cobros') ? 'Ejecutando…' : 'Ejecutar cobros'}
            </button>
          </div>
          {cobros && <Resumen items={[['Exitosos', cantidad(cobros.exitosos)], ['Fallidos', cantidad(cobros.fallidos)], ['Sin medio de pago', cantidad(cobros.sinMedioDePago)]]} />}
        </Tarjeta>
      )}
      {factura && (
        <>
          {/* Las facturas no se consultan después. */}
          <Aviso tipo="critico" titulo="Este es el único momento en que se ve la factura" texto="Las facturas no se pueden consultar después. Guarde o anote este resultado." />
          <Tarjeta mitad antetitulo="Factura generada" titulo={`Factura ${factura.número ?? factura.numero ?? ''}`}>
            <Ficha pares={[
              ['Monto total', <strong key="m">{monto(factura.monto)}</strong>],
              ['Titular', factura.titular, true],
              ['Período', factura.período],
              ['Estado', factura.estado],
              ['Emisión', fecha(factura.fechaEmisión)],
              ['Vencimiento', fecha(factura.fechaVencimiento)],
            ]} />
          </Tarjeta>
          <Tarjeta mitad titulo="Desglose de cargos">
            <Resumen items={[['Hosting', monto(cargos.hosting)], ['Dominios', monto(cargos.dominios)], ['Servicios', monto(cargos.servicios)]]} />
          </Tarjeta>
        </>
      )}
      {dialogo && <Dialogo {...dialogo} alCancelar={() => setDialogo(null)} />}
    </Pagina>
  )
}

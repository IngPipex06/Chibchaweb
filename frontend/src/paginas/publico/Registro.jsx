import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usuarios } from '../../api/servicios.js'
import { CLAVE_CORREO } from '../../api/sesion.js'
import { avisoDeError, avisoPendiente } from '../../componentes/avisos.js'
import { CAMPOS_DE_TARJETA, campoContraseñaNueva, campoCorreo, campoTipoDocumento, cuerpoDeTarjeta } from '../../componentes/camposComunes.js'
import { cuentaRegresiva } from '../../componentes/formato.js'
import Formulario from '../../componentes/Formulario.jsx'
import { useBloqueo, useEnvio, useFormulario } from '../../componentes/ganchos.js'
import { Aviso, Pagina, Tarjeta } from '../../componentes/Interfaz.jsx'
import { PAQUETES, PLANES, PREGUNTAS_DE_SEGURIDAD } from '../../componentes/valores.js'

const CAMPOS = [
  { tipo: 'titulo', etiqueta: 'Cuenta' },
  campoCorreo,
  campoContraseñaNueva,
  { nombre: 'preguntaSeguridad', etiqueta: 'Pregunta de seguridad', obligatorio: true, tipo: 'seleccion', opciones: PREGUNTAS_DE_SEGURIDAD, completo: true, ayuda: 'Se usa para recuperar la contraseña.' },
  { nombre: 'respuestaSeguridad', etiqueta: 'Respuesta de seguridad', obligatorio: true, completo: true },
  { tipo: 'titulo', etiqueta: 'Datos personales' },
  { nombre: 'nombreCompleto', etiqueta: 'Nombre completo', obligatorio: true, max: 255, completo: true, autocompletar: 'name' },
  campoTipoDocumento(),
  { nombre: 'numeroDocumento', etiqueta: 'Número de documento', obligatorio: true, max: 50, formato: 'documento', ayuda: 'CC y CE: solo números, de 6 a 10 dígitos. Pasaporte: letras y números, de 6 a 9.' },
  { nombre: 'teléfono', etiqueta: 'Teléfono', tipo: 'telefono', obligatorio: true, max: 30, autocompletar: 'tel' },
  { nombre: 'fechaNacimiento', etiqueta: 'Fecha de nacimiento', tipo: 'fecha', obligatorio: true, formato: 'mayorDeEdad' },
  { tipo: 'titulo', etiqueta: 'Servicio' },
  { nombre: 'tipoDePaquete', etiqueta: 'Tipo de paquete', tipo: 'opciones', opciones: PAQUETES, obligatorio: true, completo: true },
  { nombre: 'periodicidadDePago', etiqueta: 'Periodicidad de pago', tipo: 'opciones', opciones: PLANES, obligatorio: true, completo: true },
  { tipo: 'titulo', nombre: 'dirección', etiqueta: 'Dirección' },
  { nombre: 'calle', etiqueta: 'Calle', obligatorio: true, max: 255, completo: true },
  { nombre: 'ciudad', etiqueta: 'Ciudad', obligatorio: true, max: 100 },
  { nombre: 'departamentoOPaís', etiqueta: 'Departamento o país', obligatorio: true, max: 100 },
  { nombre: 'códigoPostal', etiqueta: 'Código postal', obligatorio: true, max: 20 },
  { tipo: 'titulo', nombre: 'tarjeta', etiqueta: 'Tarjeta' },
  ...CAMPOS_DE_TARJETA,
]
const CAMPOS_DEL_CUERPO = ['correo', 'preguntaSeguridad', 'respuestaSeguridad', 'nombreCompleto', 'tipoDocumento', 'numeroDocumento', 'teléfono', 'fechaNacimiento', 'tipoDePaquete', 'periodicidadDePago']

// El backend cuenta los intentos; el front solo aplica la espera cuando
// la respuesta trae limiteDeIntentosAlcanzado: true.
const CLAVE_BLOQUEO = 'chibchaweb.bloqueo.registro'
const TRES_MINUTOS = 3 * 60 * 1000
const limpio = (valor) => String(valor ?? '').trim()

export default function Registro() {
  const navegar = useNavigate()
  const formulario = useFormulario()
  const [ocupado, ejecutar] = useEnvio()
  const [aviso, setAviso] = useState(null)
  const bloqueo = useBloqueo(CLAVE_BLOQUEO)

  const registrar = () =>
    ejecutar('registro', async () => {
      if (bloqueo.restante) return
      if (!formulario.validar(CAMPOS)) return
      const v = formulario.valores
      const datos = Object.fromEntries(CAMPOS_DEL_CUERPO.map((nombre) => [nombre, limpio(v[nombre])]))
      datos.correo = datos.correo.toLowerCase()
      datos.contraseña = v.contraseña
      datos.dirección = { calle: limpio(v.calle), ciudad: limpio(v.ciudad), departamentoOPaís: limpio(v.departamentoOPaís), códigoPostal: limpio(v.códigoPostal) }
      datos.tarjeta = cuerpoDeTarjeta(v)
      try {
        const r = await usuarios.registrar(datos)
        if (r.pendiente) return setAviso(avisoPendiente(r, 'Su registro se completará cuando el sistema concilie los datos.'))
        localStorage.setItem(CLAVE_CORREO, datos.correo)
        // Registrarse no inicia sesión.
        navegar('/iniciar-sesion', { state: { aviso: { tipo: 'ok', titulo: 'Registro completado', texto: 'Su cuenta de cliente quedó creada. Inicie sesión para entrar.' } } })
      } catch (error) {
        if (error.datos?.limiteDeIntentosAlcanzado) bloqueo.bloquear(TRES_MINUTOS)
        formulario.marcarError(error)
        setAviso(avisoDeError(error))
      }
    })

  return (
    <Pagina
      antetitulo="Registro de cliente"
      titulo="Crear una cuenta"
      descripcion="Solo los clientes se registran por su cuenta. Distribuidores y personal reciben su acceso de un administrador."
      aviso={aviso}
      alCerrarAviso={() => setAviso(null)}
    >
      {bloqueo.restante > 0 && (
        <Aviso tipo="critico" titulo="Formulario restringido" texto={`Hubo demasiados intentos con datos incorrectos. Podrá intentar de nuevo en ${cuentaRegresiva(bloqueo.restante)}.`} />
      )}
      <Tarjeta anchoMaximo="860px">
        <div className="tarjeta-logo-encabezado">
          <img src="/tunjoLogo.svg" alt="Tunjo Logo" className="tarjeta-tunjo-emblema" />
        </div>
        <Formulario
          campos={CAMPOS}
          formulario={formulario}
          alEnviar={registrar}
          enviando={ocupado.has('registro')}
          bloqueado={bloqueo.restante > 0}
          textoEnviar="Enviar datos"
          textoEnviando="Registrando…"
          enlaces={[{ etiqueta: 'Ya tengo cuenta', alHacer: () => navegar('/iniciar-sesion') }]}
        />
      </Tarjeta>
    </Pagina>
  )
}

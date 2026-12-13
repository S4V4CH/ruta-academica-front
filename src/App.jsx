import { useEffect, useState } from 'react'
import { cargarCatalogo, sesion, salir, registrarEvento, alExpirar } from './datos.js'
import Entrada from './Entrada.jsx'
import Ruta from './Ruta.jsx'
import Pasaporte from './Pasaporte.jsx'
import MisCaminos from './MisCaminos.jsx'
import Tablero from './Tablero.jsx'

// Navegación con estado simple, sin router. Las pestañas dependen de la cuenta; la primera es el inicio.
// (Esconder una pestaña es comodidad: quien protege los datos es el servidor, que revisa el token.)
const VISTAS = {
  estudiante: [['pasaporte', 'Pasaporte'], ['caminos', 'Mis caminos'], ['ruta', 'Ruta']],
  admin: [['tablero', 'Tablero institucional'], ['ruta', 'Ruta']],
}

export default function App() {
  const [cuenta, setCuenta] = useState(sesion?.tipo ?? null) // 'estudiante' | 'admin' | null
  const [vista, setVista] = useState(cuenta ? VISTAS[cuenta][0][0] : '')
  // La selección de la ruta vive aquí para que no se pierda al cambiar de pestaña
  // y para que el pasaporte pueda abrir la ruta de una oferta ("Ver en la ruta")
  const [modo, setModo] = useState('interes') // 'interes' | 'rol'
  const [seleccion, setSeleccion] = useState('')
  // El catálogo se pide una vez al back; ninguna vista se muestra hasta tenerlo
  const [estado, setEstado] = useState('cargando') // 'cargando' | 'listo' | 'error'
  useEffect(() => { cargarCatalogo().then(() => setEstado('listo'), () => setEstado('error')) }, [])
  // Si el servidor rechaza el token (401), datos.js ya olvidó la sesión: se vuelve a la entrada con un aviso
  const [expirada, setExpirada] = useState(false)
  useEffect(() => alExpirar(() => { setExpirada(true); cambiarCuenta(null) }), [])

  // Abre la Ruta en modo rol con ese rol (desde Mis caminos o el pasaporte); cuenta como explorar el rol
  const verRol = (id) => { setModo('rol'); setSeleccion(id); setVista('ruta'); registrarEvento('explora_rol', id) }
  // Al entrar o salir se reinicia la navegación: la vista de inicio de la cuenta y la ruta vacía
  const cambiarCuenta = (tipo) => { setCuenta(tipo); setVista(tipo ? VISTAS[tipo][0][0] : ''); setModo('interes'); setSeleccion('') }

  return (
    <>
      <header className="franja">
        <div className="contenedor">
          <div className="marca">
            <b>Ruta académica</b>
            <span>Ingeniería de Sistemas · Universidad Católica Luis Amigó</span>
          </div>
          <nav className="pestanas" aria-label="Secciones">
            {cuenta && VISTAS[cuenta].map(([id, nombre]) => (
              <button key={id} className={vista === id ? 'activa' : ''} aria-current={vista === id ? 'page' : undefined} onClick={() => setVista(id)}>{nombre}</button>
            ))}
          </nav>
          {cuenta && <span className="aviso">{cuenta === 'admin' ? 'Administrador' : 'Estudiante'} · demostración</span>}
          {cuenta && <button className="salir" onClick={() => { salir(); cambiarCuenta(null) }}>Cerrar sesión</button>}
          {!cuenta && <span className="aviso">Prototipo · datos de ejemplo y simulados</span>}
        </div>
      </header>

      <main>
        {estado === 'cargando' && <p className="contenedor vacio">Cargando…</p>}
        {estado === 'error' && <p className="contenedor vacio">No se pudo conectar con el servidor. Revisa que el back esté encendido.</p>}
        {estado === 'listo' && !cuenta && <Entrada expirada={expirada} alEntrar={() => { setExpirada(false); cambiarCuenta(sesion.tipo) }} />}
        {estado === 'listo' && cuenta && vista === 'ruta' && <Ruta modo={modo} setModo={setModo} seleccion={seleccion} setSeleccion={setSeleccion} />}
        {estado === 'listo' && cuenta === 'estudiante' && vista === 'pasaporte' && <Pasaporte verEnRuta={(id) => { setModo('interes'); setSeleccion(id); setVista('ruta') }} verRol={verRol} irACaminos={() => setVista('caminos')} />}
        {estado === 'listo' && cuenta === 'estudiante' && vista === 'caminos' && <MisCaminos verRol={verRol} />}
        {estado === 'listo' && cuenta === 'admin' && vista === 'tablero' && <Tablero />}
      </main>
    </>
  )
}

import { useEffect, useState } from 'react'
import { cargarCatalogo } from './datos.js'
import Ruta from './Ruta.jsx'
import Pasaporte from './Pasaporte.jsx'
import Tablero from './Tablero.jsx'

// Navegación con estado simple, sin router: cada pestaña muestra una vista
const VISTAS = [['ruta', 'Ruta'], ['pasaporte', 'Pasaporte'], ['tablero', 'Tablero institucional']]

export default function App() {
  const [vista, setVista] = useState('ruta')
  // La selección de la ruta vive aquí para que no se pierda al cambiar de pestaña
  // y para que el pasaporte pueda abrir la ruta de una oferta ("Ver en la ruta")
  const [modo, setModo] = useState('interes') // 'interes' | 'rol'
  const [seleccion, setSeleccion] = useState('')
  // El catálogo se pide una vez al back; ninguna vista se muestra hasta tenerlo
  const [estado, setEstado] = useState('cargando') // 'cargando' | 'listo' | 'error'
  useEffect(() => { cargarCatalogo().then(() => setEstado('listo'), () => setEstado('error')) }, [])

  return (
    <>
      <header className="franja">
        <div className="contenedor">
          <div className="marca">
            <b>Ruta académica</b>
            <span>Ingeniería de Sistemas · Universidad Católica Luis Amigó</span>
          </div>
          <nav className="pestanas" aria-label="Secciones">
            {VISTAS.map(([id, nombre]) => (
              <button key={id} className={vista === id ? 'activa' : ''} aria-current={vista === id ? 'page' : undefined} onClick={() => setVista(id)}>{nombre}</button>
            ))}
          </nav>
          <span className="aviso">Prototipo · datos de ejemplo y simulados</span>
        </div>
      </header>

      <main>
        {estado === 'cargando' && <p className="contenedor vacio">Cargando…</p>}
        {estado === 'error' && <p className="contenedor vacio">No se pudo conectar con el servidor. Revisa que el back esté encendido.</p>}
        {estado === 'listo' && vista === 'ruta' && <Ruta modo={modo} setModo={setModo} seleccion={seleccion} setSeleccion={setSeleccion} />}
        {estado === 'listo' && vista === 'pasaporte' && <Pasaporte verEnRuta={(id) => { setModo('interes'); setSeleccion(id); setVista('ruta') }} />}
        {estado === 'listo' && vista === 'tablero' && <Tablero />}
      </main>
    </>
  )
}

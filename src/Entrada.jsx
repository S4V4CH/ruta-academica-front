import { useEffect, useState } from 'react'
import { entrar, pedir } from './datos.js'

// Pantalla de entrada con cuentas de demostración (sin contraseña). El servidor entrega un token y
// hace cumplir los permisos: el estudiante solo ve su pasaporte y el administrador, el tablero.
export default function Entrada({ alEntrar, expirada }) {
  const [lista, setLista] = useState([]) // estudiantes simulados: id, alias y semestre (sin notas)
  const [id, setId] = useState('')
  const [error, setError] = useState(false)
  // Preselecciona al último estudiante que entró en este navegador; si no hay, uno de 7.º semestre
  useEffect(() => {
    pedir('/api/estudiantes').then((l) => {
      setLista(l)
      setId(l.find((e) => e.id === localStorage.getItem('ultimoEstudiante'))?.id ?? l.find((e) => e.semestre === 7).id)
    }, () => setError(true))
  }, [])
  const ir = (tipo) => entrar(tipo, id).then(alEntrar, () => setError(true))

  return (
    <>
      <div className="banda">
        <div className="contenedor">
          <div>
            <h1 className="grande">Bienvenido a tu ruta académica</h1>
            <p>Elige una cuenta de demostración para entrar. Son cuentas sin contraseña y los estudiantes son simulados.</p>
          </div>
        </div>
      </div>
      <div className="contenedor flota">
        {expirada && <p className="tarjeta aviso-encuesta">Tu sesión terminó. Entra de nuevo.</p>}
        {error && <p className="vacio">No se pudo conectar con el servidor. Revisa que el back esté encendido.</p>}
        <div className="fila">
          <section className="tarjeta entrada">
            <h2>Soy estudiante</h2>
            <p>Tu pasaporte de competencias, tus caminos según tus gustos y tu desempeño, y la ruta del plan.</p>
            <label>
              Estudiante simulado
              <select value={id} onChange={(e) => setId(e.target.value)}>
                {lista.map((e) => <option key={e.id} value={e.id}>{e.alias} · semestre {e.semestre}</option>)}
              </select>
            </label>
            <button className="boton-principal" disabled={!id} onClick={() => ir('estudiante')}>Entrar como estudiante</button>
          </section>
          <section className="tarjeta entrada">
            <h2>Soy administrador</h2>
            <p>El tablero institucional: interés, demanda de competencias y hallazgos del plan, solo con datos agregados.</p>
            <button className="boton-principal" onClick={() => ir('admin')}>Entrar como administrador</button>
          </section>
        </div>
      </div>
    </>
  )
}

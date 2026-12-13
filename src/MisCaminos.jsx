import { useEffect, useState } from 'react'
import { competencias, roles, relaciones, OFERTA, pedir } from './datos.js'

const NOTA_MINIMA = 3.0

// Mis caminos: la encuesta del estudiante (qué disfrutó, qué roles le interesan, qué quiere desarrollar)
// y su resultado: el rol que le gusta, el más afín a sus gustos y el más afín a su desempeño.
export default function MisCaminos({ verRol }) {
  const [datos, setDatos] = useState(null) // /api/pasaporte: su registro y sus niveles
  const [encuesta, setEncuesta] = useState(undefined) // undefined = cargando, null = sin responder
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState({ materias: [], roles: [], competencias: [] })
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([pedir('/api/pasaporte'), pedir('/api/encuesta')])
      .then(([p, e]) => { setDatos(p); setEncuesta(e); if (e) setBorrador(e) }, () => setError('No se pudo cargar tu información.'))
  }, [])
  if (error && !datos) return <p className="contenedor vacio">{error}</p>
  if (!datos || encuesta === undefined) return <p className="contenedor vacio">Cargando…</p>

  // Marca o desmarca un id en una lista del borrador. En roles, el orden de marcado es la preferencia.
  const alternar = (campo, id) => setBorrador({ ...borrador, [campo]: borrador[campo].includes(id) ? borrador[campo].filter((x) => x !== id) : [...borrador[campo], id] })
  const guardar = () => pedir('/api/encuesta', { method: 'PUT', body: JSON.stringify(borrador) })
    .then((e) => { setEncuesta(e); setEditando(false); setError('') }, () => setError('No se pudo guardar la encuesta. Revisa que elegiste de 1 a 3 roles.'))

  const aprobadas = datos.estudiante.cursadas.filter((c) => c.nota >= NOTA_MINIMA).sort((a, b) => OFERTA[a.oferta].nombre.localeCompare(OFERTA[b.oferta].nombre))
  // Competencias técnicas: las que desarrolla al menos una oferta que no es formación de identidad
  const tecnicas = competencias.filter((c) => relaciones.ofertaCompetencia.some((r) => r.competencia === c.id && OFERTA[r.oferta].transversal !== 'identidad'))

  // ---------- Formulario ----------
  if (!encuesta || editando) return (
    <>
      <div className="banda"><div className="contenedor"><div>
        <h1>Encuesta de intereses</h1>
        <p>Cuéntanos qué disfrutaste y hacia dónde quieres ir. Con esto comparamos lo que te gusta con lo que tu desempeño muestra.</p>
      </div></div></div>
      <div className="contenedor flota">
        <section className="tarjeta encuesta">
          <h2>1. ¿Qué materias disfrutaste?</h2>
          <p className="ayuda">De las que ya aprobaste. Marca todas las que quieras.</p>
          <div className="chips">
            {aprobadas.map((c) => (
              <label key={c.oferta} className="filtro"><input type="checkbox" checked={borrador.materias.includes(c.oferta)} onChange={() => alternar('materias', c.oferta)} />{OFERTA[c.oferta].nombre}</label>
            ))}
          </div>
        </section>
        <section className="tarjeta encuesta">
          <h2>2. ¿Qué roles te interesan?</h2>
          <p className="ayuda">Hasta 3. El primero que marques es tu favorito{borrador.roles.length > 0 && `: ${roles.find((r) => r.id === borrador.roles[0]).nombre}`}.</p>
          <div className="chips">
            {roles.map((r) => (
              <label key={r.id} className="filtro">
                <input type="checkbox" checked={borrador.roles.includes(r.id)} disabled={!borrador.roles.includes(r.id) && borrador.roles.length >= 3} onChange={() => alternar('roles', r.id)} />
                {borrador.roles.includes(r.id) && <b>{borrador.roles.indexOf(r.id) + 1}.</b>} {r.nombre}
              </label>
            ))}
          </div>
        </section>
        <section className="tarjeta encuesta">
          <h2>3. ¿Qué competencias quieres desarrollar?</h2>
          <div className="chips">
            {tecnicas.map((c) => (
              <label key={c.id} className="filtro"><input type="checkbox" checked={borrador.competencias.includes(c.id)} onChange={() => alternar('competencias', c.id)} />{c.nombre}</label>
            ))}
          </div>
        </section>
        {error && <p className="ayuda error">{error}</p>}
        <div className="chips">
          <button className="boton-principal" disabled={borrador.roles.length === 0} onClick={guardar}>Guardar encuesta</button>
          {encuesta && <button className="boton" onClick={() => { setBorrador(encuesta); setEditando(false) }}>Cancelar</button>}
        </div>
      </div>
    </>
  )

  // ---------- Resultado ----------
  // Afinidad de un rol: promedio de `valor(c)` en las competencias que pide el rol, ponderado por su peso.
  // Es la misma fórmula del pasaporte; aquí se aplica a los 9 roles y con dos valores distintos.
  const afinidad = (rol, valor) => {
    const pedidas = relaciones.competenciaRol.filter((r) => r.rol === rol)
    return pedidas.reduce((s, r) => s + r.peso * valor(r.competencia), 0) / pedidas.reduce((s, r) => s + r.peso, 0)
  }
  // Gusto por una competencia: 1 si la marcó; si no, la suma de lo que la desarrollan las materias que disfrutó (tope 1)
  const gusto = (c) => encuesta.competencias.includes(c) ? 1 :
    Math.min(1, relaciones.ofertaCompetencia.filter((r) => r.competencia === c && encuesta.materias.includes(r.oferta)).reduce((s, r) => s + r.peso, 0))
  const desempeno = (c) => datos.niveles[c].propio

  const filas = roles.map((r) => ({ r, gusto: afinidad(r.id, gusto), desempeno: afinidad(r.id, desempeno) })).sort((a, b) => b.desempeno - a.desempeno)
  const favorito = filas.find((f) => f.r.id === encuesta.roles[0])
  const porGusto = [...filas].sort((a, b) => b.gusto - a.gusto)[0]
  const porDesempeno = filas[0]
  const tarjetas = [
    ['El que te gusta', 'Tu primera elección en la encuesta', favorito, favorito.desempeno, 'de afinidad por desempeño'],
    ['Más afín a tus gustos', 'Por las materias que disfrutaste y las competencias que marcaste', porGusto, porGusto.gusto, 'de afinidad por gustos'],
    ['Más afín a tu desempeño', 'Por el nivel que ya alcanzaste en cada competencia', porDesempeno, porDesempeno.desempeno, 'de afinidad por desempeño'],
  ]

  return (
    <>
      <div className="banda"><div className="contenedor">
        <div>
          <h1>Mis caminos</h1>
          <p>
            {favorito.r.id === porDesempeno.r.id
              ? `Tu interés y tu desempeño apuntan al mismo rol: ${favorito.r.nombre}.`
              : `Te gusta ${favorito.r.nombre}; por lo que has logrado, hoy estás más cerca de ${porDesempeno.r.nombre}.`}
            {' '}Toca un rol para ver su ruta.
          </p>
        </div>
        <button className="boton" onClick={() => setEditando(true)}>Editar encuesta</button>
      </div></div>

      <div className="contenedor flota">
        <div className="caminos">
          {tarjetas.map(([titulo, ayuda, f, valor, unidad]) => (
            <button key={titulo} className="tarjeta tarjeta-rol" onClick={() => verRol(f.r.id)}>
              <small>{titulo}</small>
              <b>{f.r.nombre}</b>
              <span><span className="cifra texto">{Math.round(valor * 100)} %</span> {unidad}</span>
              <span className="ayuda">{ayuda}</span>
              <span className="ir">Ver ruta hacia este rol →</span>
            </button>
          ))}
        </div>

        <section className="tarjeta">
          <h2>Todos los roles</h2>
          <p className="ayuda">
            <span className="muestra naranja" /> Afinidad por gustos · <span className="muestra" /> Afinidad por desempeño.
            Ambas son el promedio, ponderado por lo que pide el rol, de tu gusto o tu nivel en cada competencia.
          </p>
          <ul className="roles-afinidad">
            {filas.map((f) => (
              <li key={f.r.id}>
                <button onClick={() => verRol(f.r.id)}>
                  <b>{f.r.nombre}{encuesta.roles.includes(f.r.id) && <em className="etiqueta-rol">Te interesa</em>}</b>
                  <span className="barra"><span className="barra-relleno naranja" style={{ width: `${f.gusto * 100}%` }} /></span>
                  <span className="valor">{Math.round(f.gusto * 100)} %</span>
                  <span className="barra"><span className="barra-relleno" style={{ width: `${f.desempeno * 100}%` }} /></span>
                  <span className="valor">{Math.round(f.desempeno * 100)} %</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <footer>
          <p>Tu encuesta se guarda en el servidor y solo tú la ves; el tablero institucional recibe únicamente cuántos estudiantes eligieron cada rol como favorito. Las notas son simuladas.</p>
        </footer>
      </div>
    </>
  )
}

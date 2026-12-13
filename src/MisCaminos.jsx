import { useState } from 'react'
import { competencias, roles, relaciones, OFERTA, pedir } from './datos.js'

const NOTA_MINIMA = 3.0

// Afinidad de los 9 roles, de la más alta a la más baja por desempeño. La usan esta pestaña y la tarjeta
// lateral del pasaporte. Afinidad de un rol: promedio de `valor(c)` en las competencias que pide el rol,
// ponderado por su peso; con valor = nivel (desempeño) o gusto. Sin encuesta, `gusto` queda en null.
export function caminosDe(datos, encuesta) {
  const afinidad = (rol, valor) => {
    const pedidas = relaciones.competenciaRol.filter((r) => r.rol === rol)
    return pedidas.reduce((s, r) => s + r.peso * valor(r.competencia), 0) / pedidas.reduce((s, r) => s + r.peso, 0)
  }
  // Gusto por una competencia: 1 si la marcó; si no, la suma de lo que la desarrollan las materias que disfrutó (tope 1)
  const gusto = (c) => encuesta.competencias.includes(c) ? 1 :
    Math.min(1, relaciones.ofertaCompetencia.filter((r) => r.competencia === c && encuesta.materias.includes(r.oferta)).reduce((s, r) => s + r.peso, 0))
  return roles
    .map((r) => ({ r, gusto: encuesta ? afinidad(r.id, gusto) : null, desempeno: afinidad(r.id, (c) => datos.niveles[c].propio) }))
    .sort((a, b) => b.desempeno - a.desempeno)
}

// Mis caminos (pestaña del pasaporte): la encuesta del estudiante (qué disfrutó, qué roles le interesan,
// qué quiere desarrollar) y la afinidad de todos los roles. Los 3 roles destacados viven en la tarjeta lateral.
// `datos` y `encuesta` los carga el pasaporte; al guardar, `alGuardar(encuesta)` le avisa para que recargue.
export default function MisCaminos({ datos, encuesta, verRol, alGuardar }) {
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState(encuesta ?? { materias: [], roles: [], competencias: [] })
  const [error, setError] = useState('')

  // Marca o desmarca un id en una lista del borrador. En roles, el orden de marcado es la preferencia.
  const alternar = (campo, id) => setBorrador({ ...borrador, [campo]: borrador[campo].includes(id) ? borrador[campo].filter((x) => x !== id) : [...borrador[campo], id] })
  const guardar = () => pedir('/api/encuesta', { method: 'PUT', body: JSON.stringify(borrador) })
    .then((e) => { setEditando(false); setError(''); alGuardar(e) }, () => setError('No se pudo guardar la encuesta. Revisa que elegiste de 1 a 3 roles.'))

  const aprobadas = datos.estudiante.cursadas.filter((c) => c.nota >= NOTA_MINIMA).sort((a, b) => OFERTA[a.oferta].nombre.localeCompare(OFERTA[b.oferta].nombre))
  // Competencias técnicas: las que desarrolla al menos una oferta que no es formación de identidad
  const tecnicas = competencias.filter((c) => relaciones.ofertaCompetencia.some((r) => r.competencia === c.id && OFERTA[r.oferta].transversal !== 'identidad'))

  // ---------- Formulario ----------
  if (!encuesta || editando) return (
    <>
      <section className="tarjeta">
        <h2>Encuesta de intereses</h2>
        <p className="ayuda">Cuéntanos qué disfrutaste y hacia dónde quieres ir. Con esto comparamos lo que te gusta con lo que tu desempeño muestra.</p>
      </section>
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
    </>
  )

  // ---------- Resultado ----------
  const filas = caminosDe(datos, encuesta)
  const favorito = filas.find((f) => f.r.id === encuesta.roles[0])
  const porDesempeno = filas[0]

  return (
    <>
      <section className="tarjeta">
        <div className="seccion-titulo" style={{ justifyContent: 'space-between' }}>
          <h2>Mis caminos</h2>
          <button className="boton" onClick={() => setEditando(true)}>Editar encuesta</button>
        </div>
        <p className="ayuda">
          {favorito.r.id === porDesempeno.r.id
            ? `Tu interés y tu desempeño apuntan al mismo rol: ${favorito.r.nombre}.`
            : `Te gusta ${favorito.r.nombre}; por lo que has logrado, hoy estás más cerca de ${porDesempeno.r.nombre}.`}
          {' '}Toca un rol para ver su ruta.
        </p>
      </section>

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

      <p className="ayuda">Tu encuesta se guarda en el servidor y solo tú la ves; el tablero institucional recibe únicamente cuántos estudiantes eligieron cada rol como favorito.</p>
    </>
  )
}

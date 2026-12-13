import { useEffect, useState } from 'react'
import { pedir } from './datos.js'

const pct = (n) => `${Math.round(n * 100)} %`

// Vista institucional: solo agregados, nunca un estudiante individual.
// Las cuentas las hace el back (calculos.mjs → tablero) sobre los eventos guardados en SQLite;
// aquí solo se pintan. La formación transversal de identidad queda fuera.
export default function Tablero() {
  const [t, setT] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => { pedir('/api/tablero').then(setT, () => setError(true)) }, [])
  if (error) return <p className="contenedor vacio">No se pudo cargar el tablero.</p>
  if (!t) return <p className="contenedor vacio">Cargando…</p>
  const { declarados, cifras, interes, brecha, ofertasTop, semestres, calor, baja, tarde, pesoFuerte } = t

  return (
    <>
      <div className="banda">
        <div className="contenedor">
          <div>
            <h1>Tablero institucional</h1>
            <p>
              Qué dice el plan de estudios sobre cada competencia y qué exploran los estudiantes. Datos agregados y anónimos,
              diseñados con agregación y anonimización desde el origen (Ley 1581 de 2012).
            </p>
          </div>
        </div>
      </div>

      <div className="contenedor flota">
        {/* Cifras resumen */}
        <div className="rejilla" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          <div className="tarjeta" style={{ gap: 4 }}>
            <span className="ayuda">Estudiantes</span>
            <span className="cifra">{cifras.estudiantes}</span>
            <small className="ayuda">simulados y sesiones registradas</small>
          </div>
          <div className="tarjeta" style={{ gap: 4 }}>
            <span className="ayuda">Eventos de interés</span>
            <span className="cifra">{cifras.simulados + cifras.registrados}</span>
            <small className="ayuda">{cifras.simulados} simulados + <b className="registrados">{cifras.registrados}</b> registrados en vivo</small>
          </div>
          <div className="tarjeta" style={{ gap: 4 }}>
            <span className="ayuda">Competencias con cobertura baja</span>
            <span className="cifra">{baja.length}</span>
            <small className="ayuda">una sola materia fuerte · datos oficiales</small>
          </div>
          <div className="tarjeta" style={{ gap: 4 }}>
            <span className="ayuda">Rol más explorado</span>
            <span className="cifra texto">{interes[0].rol.nombre}</span>
            <small className="ayuda">{interes[0].eventos} exploraciones · {interes[0].estudiantes} estudiantes</small>
          </div>
          <div className="tarjeta" style={{ gap: 4 }}>
            <span className="ayuda">Encuestas respondidas</span>
            <span className="cifra encuestas">{cifras.encuestas}</span>
            <small className="ayuda">interés declarado por los estudiantes · registrado</small>
          </div>
        </div>

        {/* Lo que sale de datos oficiales del plan */}
        <section className="seccion">
          <div className="seccion-titulo"><h2>Hallazgos del plan</h2><span className="etiqueta oficial">Datos oficiales</span></div>
          <div className="rejilla">
            <div className="destacado">
              <h3>{baja.length === 3 ? 'Tres competencias dependen' : `${baja.length} competencias dependen`} de una sola materia</h3>
              <p className="ayuda">{baja.join(', ').replace(/, ([^,]*)$/, ' y $1')}: una única materia obligatoria las desarrolla con fuerza de {pesoFuerte} o más.</p>
            </div>
            <div className="destacado">
              <h3>Analítica e IA llega tarde</h3>
              <p className="ayuda">
                El plan sugiere {tarde.map((r) => `${r.nombre} en el nivel ${r.nivel}`).join(' y ')}. Antes solo se cubre con electivas.
              </p>
            </div>
          </div>
          <div className="tarjeta tabla-scroll">
            <table className="tabla">
              <caption className="ayuda" style={{ textAlign: 'left', paddingBottom: 8 }}>Ofertas oficiales que desarrollan cada competencia con fuerza de {pesoFuerte} o más, y el primer nivel del plan en que aparece</caption>
              <thead><tr><th>Competencia</th><th>Materias</th><th>Electivas</th><th>Primer nivel</th></tr></thead>
              <tbody>
                {[...brecha].sort((a, b) => a.materias - b.materias).map((f) => (
                  <tr key={f.c.id} className={f.materias <= 1 ? 'alerta' : ''}>
                    <td>{f.c.nombre}</td>
                    <td>{f.materias}{f.materias <= 1 && <em className="etiqueta-alerta">cobertura baja</em>}</td>
                    <td>{f.electivas}</td>
                    <td>{f.primerNivel ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Lo que declaran los estudiantes en la encuesta (real, no simulado). Solo cuántos eligieron cada rol como favorito. */}
        {declarados.length > 0 && (
          <section className="seccion">
            <div className="seccion-titulo">
              <h2>Roles declarados en la encuesta</h2><span className="etiqueta registrado">Registrado</span>
              <span className="ayuda">Rol favorito de cada estudiante que respondió la encuesta. Sin datos individuales.</span>
            </div>
            <div className="tarjeta">
              <ul className="barras declarados">
                {declarados.map((d) => (
                  <li key={d.rol.id}>
                    <span>{d.rol.nombre}</span>
                    <span className="barra"><span className="barra-relleno" style={{ width: `${(d.n / declarados[0].n) * 100}%` }} /></span>
                    <span className="valor"><b>{d.n}</b> {d.n === 1 ? 'estudiante' : 'estudiantes'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Lo que sale de eventos simulados */}
        <section className="seccion">
          <div className="seccion-titulo">
            <h2>Interés de los estudiantes</h2><span className="etiqueta simulado">Simulado · ilustrativo</span>
            <span className="ayuda">Eventos sin tendencias plantadas. El interés declarado no es comportamiento ni aptitud.</span>
          </div>
          <div className="rejilla" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))' }}>
            <div className="tarjeta">
              <h3>Roles más explorados</h3>
              <ul className="barras">
                {interes.map((f) => (
                  <li key={f.rol.id}>
                    <span>{f.rol.nombre}</span>
                    <span className="barra"><span className="barra-relleno naranja" style={{ width: `${(f.eventos / (interes[0].eventos || 1)) * 100}%` }} /></span>
                    <span className="valor"><b>{f.eventos}</b> · {f.estudiantes} est.</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="tarjeta">
              <h3>Competencias más pedidas por esos roles</h3>
              <p className="ayuda">Participación de cada rol en el interés × peso de la competencia para el rol.</p>
              <ul className="barras">
                {brecha.map((f) => (
                  <li key={f.c.id}>
                    <span>{f.c.nombre}</span>
                    <span className="barra"><span className="barra-relleno" style={{ width: `${(f.demanda / (brecha[0].demanda || 1)) * 100}%` }} /></span>
                    <span className="valor">{f.demanda.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="tarjeta">
            <h3>Ofertas con más interés</h3>
            <ol className="ranking">
              {ofertasTop.map((f) => (
                <li key={f.o.id}>
                  <span>{f.o.nombre}<small>{f.o.tipo}{f.o.fuente !== 'oficial' ? ` · ${f.o.fuente}` : ''} · lleva a {f.roles} roles</small></span>
                  <b>{f.eventos}</b>
                </li>
              ))}
            </ol>
          </div>
          <div className="tarjeta tabla-scroll">
            <h3>Qué rol explora cada semestre</h3>
            <table className="tabla calor">
              <thead><tr><th>Rol</th>{semestres.map((s) => <th key={s}>{s}.º</th>)}</tr></thead>
              <tbody>
                {interes.map(({ rol }) => (
                  <tr key={rol.id}>
                    <td>{rol.nombre}</td>
                    {semestres.map((s) => {
                      const p = calor[rol.id][s]
                      return <td key={s} style={{ background: `rgba(0, 123, 153, ${Math.min(1, p * 2.5)})`, color: p > 0.2 ? '#fff' : undefined }}>{pct(p)}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="ayuda">Participación de cada rol en las exploraciones de los estudiantes de cada semestre. Más oscuro, más participación.</p>
          </div>
        </section>

        <footer>
          <p>Eventos simulados (herramientas/simular.mjs en el back) más los registrados en vivo desde la Ruta por los estudiantes que inician sesión (con su semestre). Ofertas, pesos materia → competencia y cobertura: datos del plan (algunos pesos por validar). Pesos competencia → rol: O*NET 31.0 cuando hay equivalente.</p>
        </footer>
      </div>
    </>
  )
}

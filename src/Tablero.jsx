import { useEffect, useState } from 'react'
import { pedir, relaciones } from './datos.js'

const pct = (n) => `${Math.round(n * 100)} %`

// Vista institucional: solo agregados, nunca un estudiante individual.
// Las cuentas las hace el back (calculos.mjs → tablero) sobre los eventos guardados en SQLite;
// aquí solo se pintan. Los 4 indicadores del reto: interés por rol, brecha interés vs. oferta,
// ofertas con más interés y evolución por semestre.
export default function Tablero() {
  const [t, setT] = useState(null)
  const [error, setError] = useState(false)
  // Rol señalado con el mouse (en las barras de roles o en una fila del mapa de calor): se resalta en ambos
  // gráficos y, en Demanda vs. cobertura, las competencias que ese rol pide. '' = ninguno.
  const [rolActivo, setRolActivo] = useState('')
  useEffect(() => { pedir('/api/tablero').then(setT, () => setError(true)) }, [])
  if (error) return <p className="contenedor vacio">No se pudo cargar el tablero.</p>
  if (!t) return <p className="contenedor vacio">Cargando…</p>
  const { declarados, cifras, interes, brecha, ofertasTop, semestres, calor } = t
  const pideRolActivo = (c) => relaciones.competenciaRol.some((r) => r.rol === rolActivo && r.competencia === c)
  const enfocado = rolActivo ? 'enfocado' : '' // con un rol señalado, lo demás se atenúa
  const senalar = (id) => ({ onMouseEnter: () => setRolActivo(id), onMouseLeave: () => setRolActivo('') })

  return (
    <>
      <div className="banda">
        <div className="contenedor">
          <div>
            <h1>Tablero institucional</h1>
            <p>Datos agregados y anónimos (Ley 1581 de 2012). El interés explorado no es aptitud.</p>
          </div>
        </div>
      </div>

      <div className="contenedor flota tablero">
        {/* Cifras resumen */}
        <div className="rejilla cifras-tablero">
          <div className="tarjeta">
            <span className="ayuda">Eventos de interés</span>
            <span className="cifra">{cifras.simulados + cifras.registrados}</span>
          </div>
          <div className="tarjeta">
            <span className="ayuda">Rol más explorado</span>
            <span className="cifra texto">{interes[0].rol.nombre}</span>
            <small className="ayuda">{interes[0].eventos} exploraciones</small>
          </div>
          <div className="tarjeta">
            <span className="ayuda">Encuestas respondidas</span>
            <span className="cifra encuestas">{cifras.encuestas}</span>
            <small className="ayuda">{declarados.length > 0 ? `Favorito: ${declarados[0].rol.nombre}` : 'Aún sin respuestas'}</small>
          </div>
        </div>

        {/* Interés de los estudiantes: eventos de exploración agregados */}
        <section className="seccion">
          <div className="seccion-titulo"><h2>Interés de los estudiantes</h2></div>
          <div className="rejilla">
            <div className="tarjeta">
              <h3>Roles más explorados</h3>
              <ul className={`barras ${enfocado}`}>
                {interes.map((f) => (
                  <li key={f.rol.id} className={f.rol.id === rolActivo ? 'activo' : ''} title={`${f.rol.nombre}: ${f.eventos} exploraciones`} {...senalar(f.rol.id)}>
                    <span>{f.rol.nombre}</span>
                    <span className="barra"><span className="barra-relleno naranja" style={{ width: `${(f.eventos / (interes[0].eventos || 1)) * 100}%` }} /></span>
                    <span className="valor"><b>{f.eventos}</b></span>
                  </li>
                ))}
              </ul>
            </div>
            {/* Brecha: qué tanto piden los roles explorados cada competencia, frente a cuántas materias la cubren */}
            <div className="tarjeta">
              <h3>Demanda vs. cobertura</h3>
              <p className="ayuda">Barra: qué tanto la necesitan los roles explorados. Número: materias obligatorias que la enseñan fuerte; baja = solo una. Pasa el mouse para ver cuáles.</p>
              <ul className={`barras ${enfocado}`}>
                {brecha.map((f) => (
                  <li key={f.c.id} tabIndex={0} className={pideRolActivo(f.c.id) ? 'activo' : ''} title={`${f.c.nombre}: demanda ${f.demanda.toFixed(2)}`}>
                    <span>{f.c.nombre}</span>
                    <span className="barra"><span className="barra-relleno" style={{ width: `${(f.demanda / (brecha[0].demanda || 1)) * 100}%` }} /></span>
                    <span className="valor">
                      {f.materias} {f.materias === 1 ? 'materia' : 'materias'}
                      {f.materias <= 1 && <em className="etiqueta-alerta">baja</em>}
                    </span>
                    {/* Visible solo al pasar el mouse o enfocar la fila */}
                    <small className="ensenan">
                      {f.ensenan.length ? `Enseñada por: ${f.ensenan.join(', ').replace(/, ([^,]*)$/, ' y $1')}` : 'Ninguna materia obligatoria la enseña fuerte'}
                    </small>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rejilla fila-calor">
            <div className="tarjeta">
              <h3>Ofertas con más interés</h3>
              <ol className="ranking">
                {ofertasTop.slice(0, 5).map((f) => (
                  <li key={f.o.id}><span>{f.o.nombre}</span><b>{f.eventos}</b></li>
                ))}
              </ol>
            </div>
            <div className="tarjeta tabla-scroll">
              <h3>Qué rol explora cada semestre <small className="ayuda">(% de las exploraciones del semestre)</small></h3>
              <table className={`tabla calor ${enfocado}`}>
                <thead><tr><th>Rol</th>{semestres.map((s) => <th key={s}>{s}.º</th>)}</tr></thead>
                <tbody>
                  {interes.map(({ rol }) => (
                    <tr key={rol.id} className={rol.id === rolActivo ? 'activo' : ''} {...senalar(rol.id)}>
                      <td>{rol.nombre}</td>
                      {semestres.map((s) => {
                        const p = calor[rol.id][s]
                        return <td key={s} title={`${rol.nombre} · ${s}.º semestre: ${pct(p)} de las exploraciones`} style={{ background: `rgba(0, 123, 153, ${Math.min(1, p * 2.5)})`, color: p > 0.2 ? '#fff' : undefined }}>{Math.round(p * 100)}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <footer>
          <p>Pesos: plan de estudios y O*NET 31.0.</p>
        </footer>
      </div>
    </>
  )
}

const ANCHO = 220 // ancho de cada nodo
const ALTO = 64 // alto de cada nodo: caben dos líneas de título y el subtítulo
const PASO = 74 // distancia vertical entre nodos
const TOP = 34 // espacio para los títulos de columna
const XO = 10 // x de la columna de oferta
const XC = 380 // x de la columna de competencias
const XR = 750 // x de la columna de roles

const etiquetaTipo = { materia: 'Materia', electiva: 'Electiva', curso: 'Curso', certificacion: 'Certificación' }

export default function Grafo({
  modo, seleccion, elegir,
  ofertaNodos, compNodos, rolNodos, aristasOC, aristasCR,
  caminos, elegido, setCamino,
}) {
  const max = Math.max(ofertaNodos.length, compNodos.length, rolNodos.length)
  const alto = max * PASO + TOP + 10

  // Posición vertical de cada nodo, con cada columna centrada
  const yOferta = Object.fromEntries(ofertaNodos.map((o, i) => [o.id, TOP + ((max - ofertaNodos.length) * PASO) / 2 + i * PASO]))
  const yComp = Object.fromEntries(compNodos.map((c, i) => [c.id, TOP + ((max - compNodos.length) * PASO) / 2 + i * PASO]))
  const yRol = Object.fromEntries(rolNodos.map((r, i) => [r.id, TOP + ((max - rolNodos.length) * PASO) / 2 + i * PASO]))

  // Las aristas y nodos del camino elegido se resaltan en naranja
  const enCaminoOC = (r) => r.oferta === elegido?.oc.oferta && r.competencia === elegido?.oc.competencia
  const enCaminoCR = (r) => r.competencia === elegido?.cr.competencia && r.rol === elegido?.cr.rol

  return (
    <svg viewBox={`0 0 980 ${alto}`} width="100%" aria-label="Ruta entre oferta formativa, competencias y roles">
      <text className="col-titulo" x={XO} y={16}>Oferta académica</text>
      <text className="col-titulo" x={XC} y={16}>Competencias</text>
      <text className="col-titulo" x={XR} y={16}>Roles</text>

      {/* Curvas: de la derecha de un nodo a la izquierda del siguiente, grosor según la fuerza.
          Al tocar una, se elige el camino más fuerte que pasa por ella (caminos ya viene ordenado). */}
      {aristasOC.map((r) => (
        <path
          key={r.oferta + r.competencia}
          className={`arista ${enCaminoOC(r) ? 'camino' : ''}`}
          strokeWidth={1 + r.peso * 4}
          onClick={() => setCamino(caminos.find((k) => k.oc === r))}
          d={`M ${XO + ANCHO} ${yOferta[r.oferta] + ALTO / 2} C ${(XO + ANCHO + XC) / 2} ${yOferta[r.oferta] + ALTO / 2}, ${(XO + ANCHO + XC) / 2} ${yComp[r.competencia] + ALTO / 2}, ${XC} ${yComp[r.competencia] + ALTO / 2}`}
        >
          <title>{`Fuerza ${r.peso}`}</title>
        </path>
      ))}

      {aristasCR.map((r) => (
        <path
          key={r.competencia + r.rol}
          className={`arista ${enCaminoCR(r) ? 'camino' : ''}`}
          strokeWidth={1 + r.peso * 4}
          onClick={() => setCamino(caminos.find((k) => k.cr === r && ofertaNodos.some((o) => o.id === k.oc.oferta)))}
          d={`M ${XC + ANCHO} ${yComp[r.competencia] + ALTO / 2} C ${(XC + ANCHO + XR) / 2} ${yComp[r.competencia] + ALTO / 2}, ${(XC + ANCHO + XR) / 2} ${yRol[r.rol] + ALTO / 2}, ${XR} ${yRol[r.rol] + ALTO / 2}`}
        >
          <title>{`Fuerza ${r.peso} · ${r.evidencia ?? 'propuesto'}`}</title>
        </path>
      ))}

      {/* Nodos: HTML dentro del SVG (foreignObject) para que el texto largo se corte en dos líneas.
          Oferta y rol son botones (teclado y lector de pantalla); la competencia no es clicable. */}
      {ofertaNodos.map((o) => (
        <foreignObject key={o.id} x={XO} y={yOferta[o.id]} width={ANCHO} height={ALTO} style={{ overflow: 'visible' }}>
          <button
            className={`nodo nodo-oferta ${modo === 'interes' && o.id === seleccion ? 'activo' : ''} ${o.id === elegido?.oc.oferta ? 'en-camino' : ''}`}
            title={o.nombre}
            onClick={() => elegir('interes', o.id)}
          >
            <b>{o.nombre}</b>
            <span>
              {etiquetaTipo[o.tipo]}
              {o.semestre ? ` · nivel sugerido ${o.semestre}` : ''}
              {o.transversal ? ' · transversal' : ''}
              {o.fuente !== 'oficial' ? ` · ${o.fuente}` : ''}
            </span>
          </button>
        </foreignObject>
      ))}

      {compNodos.map((c) => (
        <foreignObject key={c.id} x={XC} y={yComp[c.id]} width={ANCHO} height={ALTO} style={{ overflow: 'visible' }}>
          <div className={`nodo nodo-comp ${c.id === elegido?.oc.competencia ? 'en-camino' : ''}`} title={c.nombre}>
            <b>{c.nombre}</b>
            <span>{c.componente}</span>
          </div>
        </foreignObject>
      ))}

      {rolNodos.map((r) => (
        <foreignObject key={r.id} x={XR} y={yRol[r.id]} width={ANCHO} height={ALTO} style={{ overflow: 'visible' }}>
          <button
            className={`nodo nodo-rol ${modo === 'rol' && r.id === seleccion ? 'activo' : ''} ${r.id === elegido?.cr.rol ? 'en-camino' : ''}`}
            title={r.descripcion}
            onClick={() => elegir('rol', r.id)}
          >
            <b>{r.nombre}</b>
            <span>{r.fuente === 'oficial' ? 'Rol oficial' : 'Rol propuesto'}</span>
          </button>
        </foreignObject>
      ))}
    </svg>
  )
}

"use client";
export default function E({ reset }: { reset: () => void }) { return <div className="ancho"><h1>Algo falló</h1><p>No se perdió lo que ya estaba guardado. Inténtalo de nuevo.</p><button className="boton" onClick={reset}>Reintentar</button></div>; }

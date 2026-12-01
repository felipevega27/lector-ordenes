// Límite de lecturas por usuario, para que nadie gaste todo el saldo de Replicate.
//
// Se cuenta por dirección IP con una "ventana deslizante": se guardan las horas
// de las últimas lecturas y solo cuentan las de la última hora.
//
// Limitación conocida: el conteo vive en la memoria del servidor. En Vercel puede
// haber más de una instancia a la vez, así que el límite es aproximado. Para un
// límite exacto en producción se usaría una base de datos compartida (por ejemplo Redis).

export function crearLimitador({ limite, ventanaMs }) {
  const registros = new Map(); // ip -> [marcas de tiempo]

  return function registrar(clave, ahora = Date.now()) {
    const recientes = (registros.get(clave) || []).filter((t) => ahora - t < ventanaMs);

    if (recientes.length >= limite) {
      registros.set(clave, recientes);
      const esperaMs = ventanaMs - (ahora - recientes[0]);
      return { permitido: false, restantes: 0, esperaMinutos: Math.max(1, Math.ceil(esperaMs / 60_000)) };
    }

    recientes.push(ahora);
    registros.set(clave, recientes);

    // Evita que el mapa crezca sin fin.
    if (registros.size > 5000) {
      for (const [k, lista] of registros) {
        if (lista.every((t) => ahora - t >= ventanaMs)) registros.delete(k);
      }
    }
    return { permitido: true, restantes: limite - recientes.length };
  };
}

export const LECTURAS_POR_HORA = Number(process.env.LECTURAS_POR_HORA) || 10;
export const limitarLecturas = crearLimitador({ limite: LECTURAS_POR_HORA, ventanaMs: 60 * 60 * 1000 });

// IP del usuario. Vercel la entrega en x-forwarded-for; en local se usa la del socket.
export function ipDe(req) {
  const reenviada = req.headers?.['x-forwarded-for'];
  if (typeof reenviada === 'string' && reenviada) return reenviada.split(',')[0].trim();
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'desconocida';
}

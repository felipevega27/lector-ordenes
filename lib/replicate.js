// Comunicación con la API HTTP de Replicate.
// Este archivo solo se ejecuta en el servidor: el token nunca llega al navegador.

const API = 'https://api.replicate.com/v1';
const TIEMPO_MAXIMO_MS = 20_000;

// Cada modelo de Replicate tiene sus propios nombres de parámetros.
// Aquí se adapta el mismo pedido (prompt + imagen) a cada uno.
// Para probar otro modelo se cambia la variable de entorno MODELO.
const ADAPTADORES = {
  'google/gemini-3-flash': ({ prompt, sistema, imagenes }) => ({
    prompt,
    system_instruction: sistema,
    images: imagenes,
    thinking_level: 'low',
    max_output_tokens: 4096,
  }),
  'openai/gpt-5': ({ prompt, sistema, imagenes }) => ({
    prompt,
    system_prompt: sistema,
    image_input: imagenes,
    reasoning_effort: 'low',
    max_completion_tokens: 4096,
  }),
};

export const MODELO = process.env.MODELO || 'google/gemini-3-flash';

// Error con un mensaje apto para mostrar al usuario y un código HTTP.
// El detalle técnico se registra en el servidor, no se envía al cliente.
export class ErrorApi extends Error {
  constructor(status, mensaje, detalle) {
    super(mensaje);
    this.status = status;
    this.detalle = detalle;
  }
}

function token() {
  const t = process.env.REPLICATE_API_TOKEN;
  if (!t) {
    throw new ErrorApi(500, 'El servidor no está configurado: falta la credencial del servicio de IA.', 'REPLICATE_API_TOKEN no definido');
  }
  return t;
}

// Traduce las respuestas de error de Replicate a mensajes claros.
async function errorDesdeRespuesta(res) {
  const cuerpo = await res.text().catch(() => '');
  const detalle = `Replicate ${res.status}: ${cuerpo.slice(0, 500)}`;
  switch (res.status) {
    case 401:
    case 403:
      return new ErrorApi(502, 'El servidor no pudo autenticarse con el servicio de IA.', detalle);
    case 402:
      return new ErrorApi(502, 'La cuenta del servicio de IA no tiene saldo disponible.', detalle);
    case 404:
      return new ErrorApi(404, 'No se encontró el modelo o la solicitud.', detalle);
    case 422:
      return new ErrorApi(502, 'El modelo rechazó los datos enviados.', detalle);
    case 429:
      return new ErrorApi(429, 'Hay demasiadas solicitudes en este momento. Espera unos segundos y vuelve a intentar.', detalle);
    default:
      return new ErrorApi(502, 'El servicio de IA no está disponible en este momento. Intenta de nuevo en un rato.', detalle);
  }
}

async function llamar(ruta, opciones = {}) {
  let res;
  try {
    res = await fetch(`${API}${ruta}`, {
      ...opciones,
      headers: {
        Authorization: `Bearer ${token()}`,
        'Content-Type': 'application/json',
        ...(opciones.headers || {}),
      },
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
  } catch (e) {
    if (e instanceof ErrorApi) throw e;
    const esTimeout = e.name === 'TimeoutError' || e.name === 'AbortError';
    throw new ErrorApi(
      504,
      esTimeout ? 'El servicio de IA tardó demasiado en responder.' : 'No se pudo conectar con el servicio de IA.',
      String(e),
    );
  }
  if (!res.ok) throw await errorDesdeRespuesta(res);
  return res.json();
}

// Crea una predicción (asíncrona) y devuelve { id, status }.
// imagenes: lista de data URI (una por página de la orden).
export async function crearPrediccion({ prompt, sistema, imagenes }) {
  const adaptar = ADAPTADORES[MODELO];
  if (!adaptar) {
    throw new ErrorApi(500, 'El modelo configurado no está soportado.', `MODELO=${MODELO}`);
  }
  const datos = await llamar(`/models/${MODELO}/predictions`, {
    method: 'POST',
    body: JSON.stringify({ input: adaptar({ prompt, sistema, imagenes }) }),
  });
  return { id: datos.id, status: datos.status };
}

// Consulta el estado de una predicción.
// Estados posibles: starting, processing, succeeded, failed, canceled.
export async function consultarPrediccion(id) {
  const datos = await llamar(`/predictions/${encodeURIComponent(id)}`);
  return {
    status: datos.status,
    // Los modelos de texto devuelven una lista de fragmentos que hay que unir.
    salida: Array.isArray(datos.output) ? datos.output.join('') : datos.output ?? null,
    error: datos.error ?? null,
    segundos: datos.metrics?.predict_time ?? null,
  };
}

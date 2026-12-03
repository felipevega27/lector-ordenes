# Lector de órdenes médicas

Prototipo para la Evaluación Sumativa 3 de *Aplicaciones de Inteligencia Artificial* (Inacap).

El paciente o la recepcionista fotografía una orden médica escrita a mano. Un modelo de visión de **Replicate** lee los exámenes solicitados, la app los cruza con el catálogo del laboratorio y muestra cómo prepararse (ayuno, tipo de muestra e indicaciones), con opción de escucharlo en voz alta.

## Problema

Las órdenes médicas suelen venir escritas a mano y con abreviaturas (HMG, PBQ, ELP, OC…). Eso provoca errores al ingresar los exámenes en recepción y pacientes que llegan sin la preparación correcta, por ejemplo sin ayuno, y deben volver otro día.

## Cómo funciona

```
Navegador (public/)                 Servidor (api/, Vercel)                Replicate
────────────────────                ─────────────────────────              ─────────────
1. Foto → se comprime a JPG   ──►   POST /api/leer-orden
                                     valida la imagen
                                     crea la predicción          ──────►   modelo de visión
                              ◄──    devuelve { id }
2. Consulta cada 1,5 s        ──►   GET /api/estado?id=…        ──────►   estado de la predicción
   y muestra el estado               si terminó: extrae el JSON,
                              ◄──    lo cruza con el catálogo
3. Revisión humana: confirmar, corregir o agregar exámenes
   (cada examen explica en lenguaje simple para qué sirve)
4. Indicaciones: ayuno máximo, muestras, indicaciones y lectura en voz alta
5. Plan del día: con la fecha y hora de la toma de muestra calcula la hora
   de la última comida, lo agrega al calendario (.ics con alarmas)
   y lo comparte por WhatsApp
```

## Funciones para el paciente

- **Plan de ayuno con hora exacta.** En vez de "12 horas de ayuno", la app dice "última comida antes de las 20:00 del martes". Genera un archivo de calendario con dos alarmas (última comida y toma de muestra) y un mensaje listo para WhatsApp, por ejemplo para avisarle a un familiar. Se calcula en el navegador, sin costo de IA (`public/plan.js`).
- **¿Para qué sirve cada examen?** Cada examen del catálogo trae una explicación corta en lenguaje simple. La escribe el equipo, no la IA, para no inventar información médica, y nunca interpreta resultados.
- **Ayuda para sacar la foto.** Consejos antes de fotografiar y revisión automática de cada foto en el navegador (`public/calidad.js`): avisa si está muy oscura, movida o es muy pequeña, antes de gastar una lectura. Mide el brillo promedio y la nitidez de los bordes (percentil 99,5 del Laplaciano). Los umbrales se calibraron con fotos de prueba y una foto real tomada en interior, para no avisar en fotos que se leen bien. No bloquea: la persona puede leer la orden igual.
- **Pensado para adultos mayores.** Botón "Agrandar letra", texto base de 18 px, botones de 48 px, palabras simples, paso actual escrito en palabras, confirmación antes de borrar y mensaje de "Listo" al descargar el calendario.
- **Órdenes de varias páginas.** Se pueden subir hasta 3 fotos; el modelo las lee como una sola orden y no repite exámenes.
- **¿Dónde hacerte los exámenes?** Mapa de Google con laboratorios clínicos en Santiago Centro, o cerca de la ubicación del usuario. Se usa el mapa en vez de una lista escrita a mano porque muestra lugares reales y actualizados (dirección, horario, reseñas). La ubicación no pasa por nuestro servidor.
- **Lista de centros cercanos.** Junto al mapa, una lista de laboratorios, CESFAM, hospitales, clínicas y centros médicos ordenados por distancia, con filtros por tipo y botones "Ver en el mapa" y "Cómo llegar" (`api/centros.js`, `lib/centros.js`). Los datos vienen de OpenStreetMap (buscador Photon), se consultan desde el servidor y se guardan 24 h en memoria. OpenStreetMap no tiene calificaciones, así que no se muestran estrellas en la lista; al tocar "Ver en el mapa", el mapa de Google muestra las estrellas y reseñas reales de ese lugar. Se excluyen centros dentales y psicológicos, que no toman muestras.
- **Límite de lecturas.** Máximo 10 lecturas por hora por usuario (variable `LECTURAS_POR_HORA`), para que nadie gaste todo el saldo de Replicate. El conteo vive en la memoria del servidor, así que en Vercel es aproximado; para un límite exacto se usaría una base de datos compartida como Redis.

El token de Replicate **solo existe en el servidor** (variable de entorno). El navegador nunca lo ve.

## Estructura

```
api/
  leer-orden.js   POST: valida la imagen y crea la predicción
  estado.js       GET: consulta la predicción, interpreta el JSON y cruza con el catálogo
  catalogo.js     GET: entrega el catálogo al navegador
lib/
  replicate.js    llamadas HTTP a Replicate, adaptadores por modelo y traducción de errores
  prompt.js       instrucciones al modelo (formato JSON y reglas de privacidad)
  cruce.js        normalización y búsqueda en el catálogo (alias y tolerancia a errores)
  catalogo.js     exámenes, alias, ayuno, indicaciones y explicación simple (datos de ejemplo)
  limite.js       límite de lecturas por hora por usuario
  http.js         respuesta de errores sin filtrar detalles internos
public/           interfaz (HTML, CSS y JS sin frameworks)
  plan.js         plan del día: hora de la última comida, calendario .ics y texto para WhatsApp
test/             pruebas del cruce con el catálogo, del plan y del límite (18 en total)
dev-server.js     servidor local que imita a Vercel
```

## Correrlo en tu computador

Requiere Node.js 20.6 o superior. No hay dependencias que instalar.

```bash
cp .env.example .env      # y pega tu token de https://replicate.com/account/api-tokens
npm run dev               # abre http://localhost:3000
npm test                  # pruebas del cruce con el catálogo
```

## Publicarlo en Vercel

1. Sube el proyecto a GitHub (el `.gitignore` ya excluye `.env`).
2. En Vercel: *Add New → Project*, importa el repositorio y deja el framework en *Other*.
3. En *Settings → Environment Variables* agrega `REPLICATE_API_TOKEN` y, si quieres, `MODELO`.
4. Despliega. Vercel sirve `public/` y convierte cada archivo de `api/` en una función.

## Modelo elegido

Por defecto se usa **`google/gemini-3-flash`**, un modelo de visión y lenguaje. Para cambiarlo, edita la variable `MODELO`; también está soportado `openai/gpt-5`.

Por qué se eligió un modelo de visión y lenguaje y no un OCR clásico:

- Los OCR especializados (por ejemplo `lucataco/glm-ocr` o `trocr-base-handwritten`) son baratos, pero están pensados para texto impreso o para líneas sueltas de escritura, y no conocen el contexto médico.
- Un modelo de visión y lenguaje usa el contexto para descifrar la letra: si en una orden de laboratorio ve "Hem…ma", deduce que dice hemograma. Además entiende abreviaturas y devuelve directamente un JSON estructurado.
- Gemini 3 Flash es rápido y de bajo costo, lo que sirve para atención en recepción.

Para la presentación conviene mostrar la comparación: la misma orden leída con un OCR y con el modelo elegido.

## Seguridad y privacidad

- El token se guarda en una variable de entorno del servidor. No aparece en el código del navegador ni en el repositorio.
- El servidor valida el tipo y el tamaño de la imagen y el formato del `id` antes de llamar a Replicate.
- Los errores se muestran al usuario con mensajes claros. El detalle técnico solo queda en los registros del servidor.
- El prompt le pide al modelo **no transcribir datos personales** (nombre, RUT, diagnóstico): solo se extraen exámenes.
- La app no guarda las imágenes. Replicate borra automáticamente las entradas y salidas de las predicciones hechas por API después de una hora.
- La ruta `/api/estado` nunca devuelve la imagen original, solo el resultado procesado.
- **Usa solo órdenes de prueba** escritas por el equipo, nunca órdenes reales de pacientes.

## Errores que se manejan

| Situación | Qué ve el usuario |
|---|---|
| No se eligió imagen o el archivo no es una imagen | Mensaje para elegir una foto |
| Imagen demasiado grande o en un formato no válido | Se comprime en el navegador; si aun así no sirve, se indica |
| Falta el token o el token es inválido (401) | "El servidor no pudo autenticarse con el servicio de IA" |
| Sin saldo (402) o demasiadas solicitudes (429) | Mensaje específico con qué hacer |
| Replicate caído o sin respuesta | Aviso de servicio no disponible o tiempo de espera agotado |
| El modelo falla o responde algo que no es JSON | "La respuesta del modelo no tuvo el formato esperado" |
| La imagen no es una orden o no se encuentran exámenes | Aviso en la revisión y opción de agregar exámenes a mano |
| Examen leído que no está en el catálogo | Marcado como "No está en el catálogo" para elegirlo a mano |
| Cortes de red durante la espera | Hasta 3 reintentos antes de mostrar el error |
| La lectura tarda más de 90 segundos | Se detiene y se ofrece reintentar |
| Más de 10 lecturas en una hora | "Alcanzaste el máximo… podrás leer otra orden en N min" |
| Más de 3 fotos o fotos demasiado grandes | Se avisa y se agregan solo las permitidas |
| No se puede obtener la ubicación | Se muestra el mapa de Santiago Centro |

## Costos de operación (estimación)

Gemini 3 Flash en Replicate cobra USD 0,50 por millón de tokens de entrada y USD 3,00 por millón de tokens de salida. Para una orden se estiman unos 2.000 tokens de entrada (imagen y prompt) y unos 1.000 de salida, es decir, **alrededor de USD 0,004 por orden**. Con 100 órdenes diarias serían unos USD 12 al mes.

Antes de la presentación, verifiquen el costo real en el panel de Replicate después de algunas pruebas.

## Limitaciones y mejoras posibles

- La lectura puede equivocarse con letra muy difícil, por eso **siempre confirma una persona**.
- El catálogo, las horas de ayuno y las indicaciones son datos de ejemplo y deben validarse con el laboratorio.
- La consulta del estado es por *polling*. En producción convendría usar los *webhooks* de Replicate, pero requieren una base de datos para guardar el resultado.
- El límite de lecturas vive en la memoria del servidor: es aproximado si Vercel levanta varias instancias.
- Ya implementado a partir de la primera versión: límite de lecturas por usuario, órdenes de varias páginas y mapa de laboratorios.
- Mejoras futuras: integrarse con el sistema de un laboratorio real, agendar la hora de toma de muestra y leer los resultados de los exámenes (sin diagnosticar).

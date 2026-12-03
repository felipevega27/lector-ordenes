// Lógica del navegador. Aquí NO hay credenciales: todo pasa por las rutas /api del servidor.

import { calcularPlan, pasosDelPlan, textoCompartir, crearIcs, formatoDia, formatoHora, valorFecha } from './plan.js';
import { evaluarCalidad, MENSAJES } from './calidad.js';

const INTERVALO_CONSULTA_MS = 1500;
const ESPERA_MAXIMA_MS = 90_000;
const LADO_MAXIMO_PX = 1600;
const MAXIMO_FOTOS = 3;
const LARGO_MAXIMO_FOTO = 1_300_000;  // margen bajo el límite de 1 MB recomendado por Replicate
const LARGO_MAXIMO_TOTAL = 3_900_000; // margen bajo el límite de 4,5 MB por solicitud de Vercel

const $ = (id) => document.getElementById(id);

const estado = {
  catalogo: [],
  fotos: [],    // { archivo, url } — una por página de la orden
  examenes: [], // { textoOriginal, interpretacion, confianza, codigo, incluido, manual }
  intento: 0,   // permite ignorar respuestas de una lectura anterior
  restantes: null,
  ubicacion: null,
};

// ---------- Utilidades ----------

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function examenPorCodigo(codigo) {
  return estado.catalogo.find((e) => e.codigo === codigo) || null;
}

function crear(etiqueta, props = {}, hijos = []) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const h of [].concat(hijos)) if (h) el.append(h);
  return el;
}

// Ícono del sprite definido en index.html.
function icono(nombre) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icono');
  svg.setAttribute('aria-hidden', 'true');
  const uso = document.createElementNS(ns, 'use');
  uso.setAttribute('href', `#i-${nombre}`);
  svg.append(uso);
  return svg;
}

// Error con mensaje para el usuario.
class ErrorUsuario extends Error {}

async function pedirJson(url, opciones) {
  let res;
  try {
    res = await fetch(url, opciones);
  } catch {
    throw new ErrorUsuario('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.');
  }
  let datos = null;
  try {
    datos = await res.json();
  } catch {
    /* respuesta sin JSON */
  }
  if (!res.ok) {
    throw new ErrorUsuario(datos?.error || `El servidor respondió con un error (${res.status}).`);
  }
  return datos;
}

// ---------- Navegación entre pasos ----------

const NOMBRE_PASO = { foto: 'Foto de la orden', revision: 'Revisión de exámenes', indicaciones: 'Tu preparación' };

function mostrarPaso(paso) {
  const orden = ['foto', 'revision', 'indicaciones'];
  $('paso-actual').textContent = `Paso ${orden.indexOf(paso) + 1} de 3 · ${NOMBRE_PASO[paso]}`;
  $('seccion-foto').hidden = paso !== 'foto';
  $('seccion-revision').hidden = paso !== 'revision';
  $('seccion-indicaciones').hidden = paso !== 'indicaciones';

  document.querySelectorAll('.pasos li').forEach((li) => {
    const i = orden.indexOf(li.dataset.paso);
    li.classList.toggle('hecho', i < orden.indexOf(paso));
    if (li.dataset.paso === paso) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });

  const titulo = { foto: null, revision: 'titulo-revision', indicaciones: 'titulo-indicaciones' }[paso];
  if (titulo) {
    $(titulo).setAttribute('tabindex', '-1');
    $(titulo).focus({ preventScroll: true });
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- Paso 1: fotos ----------

function mostrarError(mensaje) {
  $('error-texto').textContent = mensaje;
  $('error').hidden = false;
  $('estado').hidden = true;
  $('hoja').classList.remove('leyendo');
  bloquear(false);
}

function ocultarError() {
  $('error').hidden = true;
}

function bloquear(si) {
  $('boton-leer').disabled = si;
  $('boton-cambiar').disabled = si;
  document.querySelectorAll('.miniatura-quitar').forEach((b) => (b.disabled = si));
}

function marcarEtapa(etapa, segundos) {
  $('estado').hidden = false;
  const etapas = ['preparando', 'enviando', 'leyendo'];
  const actual = etapas.indexOf(etapa);
  document.querySelectorAll('.estado-lista li').forEach((li) => {
    const i = etapas.indexOf(li.dataset.etapa);
    li.classList.toggle('lista', i < actual);
    li.classList.toggle('activa', i === actual);
  });
  $('segundos').textContent = etapa === 'leyendo' && segundos ? `(${segundos} s)` : '';
}

function agregarFotos(archivos) {
  const lista = [...(archivos || [])];
  if (lista.length === 0) return;
  ocultarError();

  if (lista.some((a) => !a.type.startsWith('image/'))) {
    mostrarError('Uno de los archivos no es una imagen. Elige fotos de la orden.');
    return;
  }
  const espacio = MAXIMO_FOTOS - estado.fotos.length;
  if (lista.length > espacio) {
    mostrarError(`Puedes subir hasta ${MAXIMO_FOTOS} fotos por orden. Se agregaron solo las primeras.`);
  }
  for (const archivo of lista.slice(0, Math.max(0, espacio))) {
    const foto = { archivo, url: URL.createObjectURL(archivo), calidad: null };
    estado.fotos.push(foto);
    // Revisa la foto en segundo plano y vuelve a dibujar cuando termina.
    analizarFoto(archivo).then((calidad) => {
      foto.calidad = calidad;
      if (estado.fotos.includes(foto)) dibujarFotos();
    });
  }
  dibujarFotos();
  $('boton-leer').focus();
}

// Pasa la foto a escala de grises (máx. 1000 px) y evalúa brillo y nitidez.
// Si algo falla, no se muestra ningún aviso: la revisión es una ayuda, no un requisito.
async function analizarFoto(archivo) {
  try {
    const bitmap = await createImageBitmap(archivo);
    const escala = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const ancho = Math.max(3, Math.round(bitmap.width * escala));
    const alto = Math.max(3, Math.round(bitmap.height * escala));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    const { data } = ctx.getImageData(0, 0, ancho, alto);
    const gris = new Uint8ClampedArray(ancho * alto);
    for (let i = 0, j = 0; i < gris.length; i++, j += 4) {
      gris[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
    }
    const resultado = evaluarCalidad({ gris, ancho, alto, anchoOriginal: bitmap.width, altoOriginal: bitmap.height });
    bitmap.close?.();
    return resultado;
  } catch {
    return null;
  }
}

function retomarFoto(indice) {
  quitarFoto(indice);
  $('archivo').click();
}

function quitarFoto(indice) {
  const [foto] = estado.fotos.splice(indice, 1);
  if (foto) URL.revokeObjectURL(foto.url);
  ocultarError();
  dibujarFotos();
}

function dibujarFotos() {
  const hay = estado.fotos.length > 0;
  $('hoja-vacia').hidden = hay;
  $('vista-previa').hidden = !hay;
  $('acciones-foto').hidden = !hay;
  $('estado').hidden = true;
  $('boton-cambiar').hidden = estado.fotos.length >= MAXIMO_FOTOS;

  const n = estado.fotos.length;
  $('contador-fotos').textContent = `${n} de ${MAXIMO_FOTOS} fotos`;

  const conProblemas = estado.fotos
    .map((foto, i) => ({ i, problemas: foto.calidad?.problemas || [] }))
    .filter((f) => f.problemas.length > 0);

  // Consejos: siempre antes de la primera foto, y de nuevo si alguna salió mal.
  $('consejos').hidden = hay && conProblemas.length === 0;

  const avisos = $('avisos-fotos');
  avisos.hidden = conProblemas.length === 0;
  avisos.replaceChildren(
    ...conProblemas.map(({ i, problemas }) =>
      crear('div', { class: 'aviso-foto' }, [
        crear('p', {}, [
          crear('strong', { text: `Página ${i + 1}: ` }),
          problemas.map((p) => MENSAJES[p]).join(' '),
        ]),
        crear('button', { type: 'button', class: 'boton boton-secundario boton-chico', onclick: () => retomarFoto(i) }, [
          icono('camara'),
          'Tomar otra foto',
        ]),
      ]),
    ),
    ...(conProblemas.length ? [crear('p', { class: 'nota', text: 'Si se lee bien, puedes leer la orden igual.' })] : []),
  );

  $('miniaturas').replaceChildren(
    ...estado.fotos.map((foto, i) =>
      crear('li', {
        class: `miniatura${foto.calidad?.problemas.length ? ' con-aviso' : ''}`,
        'data-brillo': foto.calidad?.brillo,
        'data-nitidez': foto.calidad?.nitidez,
      }, [
        crear('img', { src: foto.url, alt: `Página ${i + 1} de la orden` }),
        crear('span', { class: 'miniatura-etiqueta', text: `Página ${i + 1}` }),
        foto.calidad?.problemas.length
          ? crear('span', { class: 'miniatura-alerta' }, [icono('alerta'), 'Revisar'])
          : null,
        crear('button', {
          type: 'button',
          class: 'miniatura-quitar',
          'aria-label': `Quitar la página ${i + 1}`,
          onclick: () => quitarFoto(i),
        }, [icono('x')]),
      ]),
    ),
  );
}

// Reduce la foto antes de enviarla: menos datos, más rápido y más barato.
async function comprimir(archivo, largoMaximo) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(archivo);
  } catch {
    throw new ErrorUsuario('No se pudo abrir una de las fotos. Prueba con imágenes JPG o PNG.');
  }
  const escala = Math.min(1, LADO_MAXIMO_PX / Math.max(bitmap.width, bitmap.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(bitmap.width * escala);
  lienzo.height = Math.round(bitmap.height * escala);
  lienzo.getContext('2d').drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
  bitmap.close?.();

  for (const calidad of [0.85, 0.75, 0.65, 0.5, 0.4]) {
    const dataUrl = lienzo.toDataURL('image/jpeg', calidad);
    if (dataUrl.length <= largoMaximo) return dataUrl;
  }
  throw new ErrorUsuario('Una foto sigue siendo muy grande después de comprimirla. Prueba con otra.');
}

async function leerOrden() {
  if (estado.fotos.length === 0) return;
  const intento = ++estado.intento;
  ocultarError();
  bloquear(true);

  try {
    marcarEtapa('preparando');
    // Con varias fotos, cada una se comprime más para no pasar el límite total.
    const largo = Math.min(LARGO_MAXIMO_FOTO, Math.floor(LARGO_MAXIMO_TOTAL / estado.fotos.length));
    const imagenes = [];
    for (const foto of estado.fotos) imagenes.push(await comprimir(foto.archivo, largo));

    marcarEtapa('enviando');
    const { id, restantes } = await pedirJson('/api/leer-orden', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imagenes }),
    });
    estado.restantes = restantes ?? null;

    $('hoja').classList.add('leyendo');
    const inicio = Date.now();
    let fallosSeguidos = 0;

    while (true) {
      if (intento !== estado.intento) return; // el usuario empezó otra lectura
      const segundos = Math.round((Date.now() - inicio) / 1000);
      marcarEtapa('leyendo', segundos);

      if (Date.now() - inicio > ESPERA_MAXIMA_MS) {
        throw new ErrorUsuario('La lectura está tardando demasiado. Intenta de nuevo en un momento.');
      }

      await esperar(INTERVALO_CONSULTA_MS);

      let r;
      try {
        r = await pedirJson(`/api/estado?id=${encodeURIComponent(id)}`);
        fallosSeguidos = 0;
      } catch (e) {
        // Un corte de red puntual no debe botar toda la lectura.
        if (++fallosSeguidos >= 3) throw e;
        continue;
      }

      if (r.estado === 'failed') throw new ErrorUsuario(r.error);
      if (r.estado === 'succeeded') {
        if (intento !== estado.intento) return;
        $('hoja').classList.remove('leyendo');
        $('estado').hidden = true;
        bloquear(false);
        mostrarRevision(r.resultado);
        return;
      }
    }
  } catch (e) {
    if (intento !== estado.intento) return;
    console.error(e);
    mostrarError(e instanceof ErrorUsuario ? e.message : 'Ocurrió un error inesperado. Intenta de nuevo.');
  }
}

function reiniciar() {
  estado.intento++;
  for (const foto of estado.fotos) URL.revokeObjectURL(foto.url);
  estado.fotos = [];
  estado.examenes = [];
  $('archivo').value = '';
  $('hoja').classList.remove('leyendo');
  dibujarFotos();
  ocultarError();
  bloquear(false);
  detenerVoz();
  mostrarPaso('foto');
}

// ---------- Paso 2: revisión ----------

function mostrarRevision(resultado) {
  estado.examenes = resultado.examenes.map((e) => ({ ...e, incluido: Boolean(e.codigo) }));

  const avisos = [];
  if (!resultado.esOrdenMedica) avisos.push('La imagen no parece ser una orden médica. Revisa la foto o agrega los exámenes a mano.');
  else if (estado.examenes.length === 0) avisos.push('No se encontraron exámenes en la orden. Puedes agregarlos a mano o probar con una foto más nítida.');
  if (resultado.legibilidad === 'mala') avisos.push('La orden es difícil de leer. Revisa cada examen con atención.');
  if (resultado.observaciones) avisos.push(`Nota del modelo: ${resultado.observaciones}`);

  const aviso = $('aviso-lectura');
  aviso.replaceChildren(...avisos.map((t) => crear('p', { text: t })));
  aviso.hidden = avisos.length === 0;

  const partes = [`Leído con ${resultado.modelo}`];
  if (resultado.segundos) partes.push(`${resultado.segundos.toFixed(1)} s de procesamiento`);
  if (estado.restantes != null) partes.push(`te quedan ${estado.restantes} lecturas en esta hora`);
  $('pie-tecnico').textContent = `${partes.join(' · ')}.`;

  dibujarExamenes();
  mostrarPaso('revision');
}

function opcionesCatalogo(seleccionado, textoVacio) {
  const opciones = [crear('option', { value: '', text: textoVacio })];
  for (const e of estado.catalogo) {
    opciones.push(crear('option', { value: e.codigo, text: e.nombre, selected: e.codigo === seleccionado }));
  }
  return opciones;
}

function dibujarExamenes() {
  const lista = $('lista-examenes');
  lista.replaceChildren();

  estado.examenes.forEach((ex, i) => {
    const idCheck = `ex-${i}`;
    const idSelect = `ex-sel-${i}`;

    const check = crear('input', {
      type: 'checkbox',
      id: idCheck,
      checked: ex.incluido,
      onchange: (ev) => {
        ex.incluido = ev.target.checked;
        item.classList.toggle('desmarcado', !ex.incluido);
      },
    });

    const select = crear(
      'select',
      {
        id: idSelect,
        onchange: (ev) => {
          ex.codigo = ev.target.value || null;
          if (ex.codigo) ex.incluido = true;
          dibujarExamenes();
        },
      },
      opcionesCatalogo(ex.codigo, 'Sin coincidencia'),
    );

    // Palabras simples en vez de "confianza alta / media / baja".
    const TEXTO_CONFIANZA = {
      alta: 'Leído con seguridad',
      media: 'Revisa este examen',
      baja: 'No estamos seguros: revísalo',
    };
    let marca;
    if (!ex.codigo) marca = crear('span', { class: 'marca marca-revisar', text: 'No está en la lista: elige el examen' });
    else if (ex.manual) marca = crear('span', { class: 'marca marca-media', text: 'Agregado a mano' });
    else marca = crear('span', { class: `marca marca-${ex.confianza}`, text: TEXTO_CONFIANZA[ex.confianza] || TEXTO_CONFIANZA.baja });

    const leido = ex.manual
      ? crear('p', { class: 'examen-leido', text: '(agregado a mano)' })
      : crear('label', { class: 'examen-leido', for: idCheck, text: `“${ex.textoOriginal || ex.interpretacion}”` });

    const paraQue = ex.codigo ? examenPorCodigo(ex.codigo)?.paraQue : null;

    const item = crear('li', { class: `examen${ex.incluido ? '' : ' desmarcado'}` }, [
      check,
      crear('div', { class: 'examen-cuerpo' }, [
        leido,
        crear('div', { class: 'examen-fila' }, [
          crear('label', { for: idSelect, text: 'Examen:' }),
          select,
          marca,
        ]),
        paraQue &&
          crear('details', { class: 'examen-info' }, [
            crear('summary', { text: '¿Para qué sirve?' }),
            crear('p', { class: 'examen-para-que', text: paraQue }),
          ]),
      ]),
    ]);
    if (ex.manual) check.setAttribute('aria-label', examenPorCodigo(ex.codigo)?.nombre || 'Examen agregado');
    lista.append(item);
  });
}

function agregarManual() {
  const codigo = $('selector-agregar').value;
  if (!codigo) return;
  const existente = estado.examenes.find((e) => e.codigo === codigo);
  if (existente) {
    existente.incluido = true;
  } else {
    estado.examenes.push({ textoOriginal: '', interpretacion: '', confianza: 'alta', codigo, incluido: true, manual: true });
  }
  $('selector-agregar').value = '';
  dibujarExamenes();
}

// ---------- Paso 3: preparación ----------

function confirmados() {
  const vistos = new Set();
  return estado.examenes
    .filter((e) => e.incluido && e.codigo)
    .map((e) => examenPorCodigo(e.codigo))
    .filter((e) => e && !vistos.has(e.codigo) && vistos.add(e.codigo));
}

function confirmar() {
  const examenes = confirmados();
  if (examenes.length === 0) {
    const aviso = $('aviso-lectura');
    aviso.replaceChildren(crear('p', { text: 'Marca al menos un examen del catálogo para continuar.' }));
    aviso.hidden = false;
    aviso.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const maximo = examenes.reduce((m, e) => (e.ayunoHoras > m.ayunoHoras ? e : m), examenes[0]);
  const ayuno = $('ayuno');
  ayuno.classList.toggle('sin-ayuno', maximo.ayunoHoras === 0);
  ayuno.replaceChildren(
    crear('span', { class: 'ayuno-etiqueta' }, [icono('reloj'), 'Ayuno']),
    ...(maximo.ayunoHoras === 0
      ? [
          crear('span', { class: 'ayuno-horas', text: 'Sin ayuno' }),
          crear('span', { class: 'ayuno-texto', text: 'Ninguno de estos exámenes requiere ayuno.' }),
        ]
      : [
          crear('span', { class: 'ayuno-horas', text: `${maximo.ayunoHoras} horas` }),
          crear('span', { class: 'ayuno-texto', text: `Lo exige ${maximo.nombre}. Durante el ayuno puedes tomar agua.` }),
        ]),
  );

  // Lista compacta: nombre y muestra; la explicación se despliega al tocar.
  $('lista-confirmados').replaceChildren(
    ...examenes.map((e) =>
      crear('li', {}, [
        crear('details', {}, [
          crear('summary', {}, [
            crear('strong', { text: e.nombre }),
            crear('span', { class: 'muestra', text: e.muestra }),
            icono('abajo'),
          ]),
          e.paraQue && crear('p', { class: 'para-que', text: e.paraQue }),
        ]),
      ]),
    ),
  );

  const conIndicaciones = examenes.filter((e) => e.indicaciones);
  $('lista-indicaciones').replaceChildren(
    ...conIndicaciones.map((e) => crear('li', {}, [crear('strong', { text: `${e.nombre}: ` }), e.indicaciones])),
  );
  $('bloque-indicaciones').hidden = conIndicaciones.length === 0;
  $('chip-indicaciones').hidden = conIndicaciones.length === 0;

  dibujarPlan();
  mostrarPaso('indicaciones');
}

// ---------- Plan del día del examen ----------

const primeraMayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function planActual() {
  return calcularPlan(confirmados(), $('fecha-toma').value, $('hora-toma').value);
}

function dibujarPlan() {
  const plan = planActual();
  const aviso = $('aviso-plan');

  if (!plan) {
    $('linea-tiempo').replaceChildren();
    $('acciones-plan').hidden = true;
    aviso.textContent = 'Elige el día y la hora de tu toma de muestra para armar tu plan.';
    aviso.hidden = false;
    return;
  }

  const yaPaso = plan.toma.getTime() < Date.now();
  aviso.textContent = yaPaso ? 'Esa fecha y hora ya pasaron. Revisa el día de tu toma de muestra.' : '';
  aviso.hidden = !yaPaso;
  $('acciones-plan').hidden = false;

  $('linea-tiempo').replaceChildren(
    ...pasosDelPlan(plan).map((p) =>
      crear('li', {}, [
        crear('p', { class: 'cuando', text: p.cuando ? `${primeraMayuscula(formatoDia(p.cuando))}, ${formatoHora(p.cuando)}` : p.etiqueta }),
        crear('p', { class: 'que', text: p.titulo }),
        crear('p', { class: 'detalle', text: p.detalle }),
      ]),
    ),
  );

  $('boton-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(textoCompartir(plan))}`;
}

// El archivo de calendario (.ics) se ofrece solo en celulares y tablets:
// ahí se abre directo en la app de calendario y las alarmas suenan en el bolsillo.
function esCelular() {
  if (navigator.userAgentData?.mobile) return true;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  // iPadOS se presenta como Mac, pero tiene pantalla táctil.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

function descargarCalendario() {
  const plan = planActual();
  if (!plan) return;
  const archivo = new Blob([crearIcs(plan)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(archivo);
  const enlace = crear('a', { href: url, download: 'preparacion-examenes.ics' });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  mostrarAviso('Listo: abre el archivo descargado para guardar las alarmas en tu calendario.');
}

// Mensaje breve que confirma que algo funcionó.
let temporizadorAviso;
function mostrarAviso(texto) {
  const aviso = $('aviso-flotante');
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => (aviso.hidden = true), 6000);
}

// Evita perder la lectura por un toque accidental.
function pedirReinicio() {
  if (estado.examenes.length > 0 && !window.confirm('¿Quieres leer otra orden? Se borrarán los exámenes de esta orden.')) return;
  reiniciar();
}

// ---------- Tamaño de letra ----------

const CLAVE_LETRA = 'letra-grande';

function aplicarLetra(grande) {
  document.documentElement.classList.toggle('letra-grande', grande);
  $('boton-letra').setAttribute('aria-pressed', String(grande));
  $('texto-letra').textContent = grande ? 'Letra normal' : 'Agrandar letra';
}

function iniciarLetra() {
  aplicarLetra(localStorage.getItem(CLAVE_LETRA) === '1');
  $('boton-letra').addEventListener('click', () => {
    const grande = !document.documentElement.classList.contains('letra-grande');
    localStorage.setItem(CLAVE_LETRA, grande ? '1' : '0');
    aplicarLetra(grande);
  });
}

// ---------- Mapa de laboratorios ----------
// Se usa el mapa de Google (sin clave de API): muestra lugares reales y actualizados,
// en vez de una lista escrita a mano que podría quedar desactualizada.

function dibujarMapa() {
  const u = estado.ubicacion;
  const consulta = u ? 'laboratorio clínico' : 'laboratorio clínico, Santiago Centro, Chile';
  const centro = u ? `&ll=${u.lat},${u.lng}` : '';
  $('mapa-labs').src = `https://maps.google.com/maps?q=${encodeURIComponent(consulta)}${centro}&z=15&output=embed`;
  $('enlace-mapa').href = u
    ? `https://www.google.com/maps/search/${encodeURIComponent('laboratorio clínico')}/@${u.lat},${u.lng},15z`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('laboratorio clínico Santiago Centro')}`;
  $('texto-mapa').textContent = u
    ? 'Laboratorios clínicos cerca de tu ubicación, según Google Maps. Revisa el horario y si atienden con tu previsión (Fonasa o Isapre).'
    : 'Laboratorios clínicos en Santiago Centro, según Google Maps. Revisa el horario y si atienden con tu previsión (Fonasa o Isapre).';
}

function abrirLaboratorios() {
  cerrarBurbuja(false);
  if (!$('mapa-labs').getAttribute('src')) dibujarMapa(); // el mapa se carga solo cuando se pide
  if (!estado.centrosDe) cargarCentros();
  $('panel-labs').showModal();
}

// ---------- Lista de centros cercanos (OpenStreetMap) ----------

const NOMBRE_CATEGORIA = {
  laboratorio: 'Laboratorio',
  cesfam: 'CESFAM',
  hospital: 'Hospital',
  clinica: 'Clínica',
  centro: 'Centro médico',
};

const formatoDistancia = (m) =>
  m < 1000 ? `a ${Math.round(m / 10) * 10} m` : `a ${(m / 1000).toFixed(1).replace('.', ',')} km`;

async function cargarCentros() {
  const u = estado.ubicacion;
  const llave = u ? `${u.lat},${u.lng}` : 'centro';
  estado.centrosDe = llave;
  $('estado-centros').textContent = 'Buscando centros…';
  $('lista-centros').replaceChildren();
  try {
    const consulta = u ? `?lat=${u.lat}&lng=${u.lng}` : '';
    const { centros } = await pedirJson(`/api/centros${consulta}`);
    if (estado.centrosDe !== llave) return; // llegó una búsqueda más nueva
    estado.centros = centros;
    dibujarCentros();
  } catch (e) {
    if (estado.centrosDe !== llave) return;
    estado.centrosDe = null; // permite reintentar al volver a abrir
    estado.centros = [];
    $('estado-centros').textContent = e instanceof ErrorUsuario ? e.message : 'No pudimos cargar la lista. Usa el mapa.';
  }
}

function dibujarCentros() {
  const filtro = estado.filtroCentros || 'todos';
  document.querySelectorAll('.filtro').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtro === filtro)));

  const todos = estado.centros || [];
  const visibles = filtro === 'todos' ? todos : todos.filter((c) => c.categoria === filtro);
  const donde = estado.ubicacion ? 'de ti' : 'de Santiago Centro';
  $('estado-centros').textContent = todos.length
    ? `${visibles.length} ${visibles.length === 1 ? 'centro' : 'centros'} cerca ${donde}`
    : 'No encontramos centros cerca. Usa el mapa.';

  $('lista-centros').replaceChildren(
    ...(visibles.length === 0 && todos.length
      ? [crear('li', { class: 'centro' }, [crear('p', { class: 'centro-dir', text: 'No hay centros de este tipo cerca. Prueba con otro filtro.' })])]
      : visibles.map((c) =>
          crear('li', { class: 'centro' }, [
            crear('div', { class: 'centro-cabeza' }, [
              crear('strong', { text: c.nombre }),
              crear('span', { class: `categoria cat-${c.categoria}`, text: NOMBRE_CATEGORIA[c.categoria] }),
            ]),
            crear('p', {
              class: 'centro-dir',
              text: [[c.direccion, c.comuna].filter(Boolean).join(', '), formatoDistancia(c.distancia)].filter(Boolean).join(' · '),
            }),
            crear('div', { class: 'centro-acciones' }, [
              crear('button', { type: 'button', class: 'boton boton-secundario boton-chico', onclick: () => verCentroEnMapa(c) }, [
                icono('pin'),
                'Ver en el mapa',
              ]),
              crear('a', {
                class: 'boton boton-texto boton-chico',
                href: `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`,
                target: '_blank',
                rel: 'noopener',
              }, ['Cómo llegar', icono('externo')]),
            ]),
          ]),
        )),
  );
}

function verCentroEnMapa(c) {
  const consulta = [c.nombre, c.direccion, c.comuna, 'Chile'].filter(Boolean).join(', ');
  $('mapa-labs').src = `https://maps.google.com/maps?q=${encodeURIComponent(consulta)}&z=17&output=embed`;
  $('contenedor-mapa').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function buscarCerca() {
  const aviso = $('aviso-mapa');
  if (!('geolocation' in navigator)) {
    aviso.textContent = 'Tu navegador no permite obtener la ubicación. Mostramos Santiago Centro.';
    aviso.hidden = false;
    return;
  }
  aviso.textContent = 'Buscando tu ubicación…';
  aviso.hidden = false;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      estado.ubicacion = { lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) };
      aviso.hidden = true;
      dibujarMapa();
      cargarCentros();
    },
    () => {
      aviso.textContent = 'No pudimos obtener tu ubicación (revisa el permiso del navegador). Mostramos Santiago Centro.';
    },
    { timeout: 10_000, maximumAge: 300_000 },
  );
}

// ---------- Asistente y botón para volver arriba ----------

const CLAVE_ASISTENTE = 'asistente-visto';

function abrirBurbuja() {
  $('burbuja').hidden = false;
  $('boton-asistente').setAttribute('aria-expanded', 'true');
}

// recordar: si el usuario la cerró, no se vuelve a abrir sola en esta sesión.
function cerrarBurbuja(recordar = true) {
  $('burbuja').hidden = true;
  $('boton-asistente').setAttribute('aria-expanded', 'false');
  if (recordar) sessionStorage.setItem(CLAVE_ASISTENTE, '1');
}

function iniciarAsistente() {
  $('boton-asistente').addEventListener('click', () => ($('burbuja').hidden ? abrirBurbuja() : cerrarBurbuja()));
  $('cerrar-burbuja').addEventListener('click', () => cerrarBurbuja());
  $('burbuja-si').addEventListener('click', () => {
    sessionStorage.setItem(CLAVE_ASISTENTE, '1');
    abrirLaboratorios();
  });
  // Saluda una vez por sesión, unos segundos después de cargar.
  if (!sessionStorage.getItem(CLAVE_ASISTENTE)) setTimeout(abrirBurbuja, 2500);
}

function iniciarBotonSubir() {
  const boton = $('boton-subir');
  const revisar = () => (boton.hidden = window.scrollY < 500);
  window.addEventListener('scroll', revisar, { passive: true });
  boton.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  revisar();
}

// ---------- Voz ----------

function textoParaVoz() {
  const examenes = confirmados();
  const max = Math.max(...examenes.map((e) => e.ayunoHoras));
  const plan = planActual();
  const partes = [
    max === 0 ? 'Estos exámenes no requieren ayuno.' : `Debe venir con ${max} horas de ayuno. Puede tomar agua.`,
    ...(plan?.ultimaComida
      ? [`Su última comida debe ser antes de las ${formatoHora(plan.ultimaComida)} del ${formatoDia(plan.ultimaComida)}.`]
      : []),
    `Sus exámenes son: ${examenes.map((e) => e.nombre.replace(/\(.*?\)/g, '')).join(', ')}.`,
    ...examenes.filter((e) => e.indicaciones).map((e) => `Para ${e.nombre.replace(/\(.*?\)/g, '')}: ${e.indicaciones}`),
  ];
  return partes.join(' ');
}

function detenerVoz() {
  window.speechSynthesis?.cancel();
  $('texto-escuchar').textContent = 'Escuchar indicaciones';
}

function escuchar() {
  const voz = window.speechSynthesis;
  if (!voz) return;
  if (voz.speaking) {
    detenerVoz();
    return;
  }
  const frase = new SpeechSynthesisUtterance(textoParaVoz());
  frase.lang = 'es-CL';
  frase.rate = 0.95;
  frase.onend = frase.onerror = () => ($('texto-escuchar').textContent = 'Escuchar indicaciones');
  $('texto-escuchar').textContent = 'Detener audio';
  voz.speak(frase);
}

// ---------- Inicio ----------

async function cargarCatalogo() {
  try {
    const { catalogo } = await pedirJson('/api/catalogo');
    estado.catalogo = catalogo;
    $('selector-agregar').replaceChildren(...opcionesCatalogo(null, 'Elige un examen'));
  } catch {
    mostrarError('No se pudo cargar el catálogo de exámenes. Recarga la página.');
  }
}

function iniciar() {
  $('archivo').addEventListener('change', (e) => {
    agregarFotos(e.target.files);
    e.target.value = ''; // permite volver a elegir la misma foto
  });
  $('boton-cambiar').addEventListener('click', () => $('archivo').click());
  $('boton-leer').addEventListener('click', leerOrden);
  $('boton-reintentar').addEventListener('click', () => (estado.fotos.length ? leerOrden() : reiniciar()));
  $('boton-agregar').addEventListener('click', agregarManual);
  $('boton-confirmar').addEventListener('click', confirmar);
  $('boton-volver').addEventListener('click', pedirReinicio);
  $('boton-nueva').addEventListener('click', pedirReinicio);
  iniciarLetra();
  $('boton-editar').addEventListener('click', () => {
    detenerVoz();
    mostrarPaso('revision');
  });
  $('boton-escuchar').addEventListener('click', escuchar);
  if (!('speechSynthesis' in window)) $('boton-escuchar').hidden = true;
  $('boton-ubicacion').addEventListener('click', buscarCerca);
  document.querySelectorAll('[data-abrir-labs]').forEach((b) => b.addEventListener('click', abrirLaboratorios));
  document.querySelectorAll('.filtro').forEach((b) =>
    b.addEventListener('click', () => {
      estado.filtroCentros = b.dataset.filtro;
      dibujarCentros();
    }),
  );
  $('cerrar-labs').addEventListener('click', () => $('panel-labs').close());
  // Cerrar el panel al tocar fuera de él.
  $('panel-labs').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });
  iniciarAsistente();
  iniciarBotonSubir();

  // Plan: por defecto, mañana a las 08:00 (horario típico de toma de muestras).
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  $('fecha-toma').value = valorFecha(manana);
  $('fecha-toma').min = valorFecha(new Date());
  $('fecha-toma').addEventListener('input', dibujarPlan);
  $('hora-toma').addEventListener('input', dibujarPlan);
  $('boton-calendario').addEventListener('click', descargarCalendario);
  if (!esCelular()) {
    $('boton-calendario').hidden = true;
    $('nota-calendario').textContent =
      'Abre esta página en tu celular para agregar el plan a tu calendario, con alarmas antes de tu última comida y de la toma de muestra.';
  }

  // Arrastrar y soltar fotos sobre la tarjeta (en computador).
  const zona = $('hoja');
  zona.addEventListener('dragover', (e) => {
    e.preventDefault();
    zona.classList.add('arrastrando');
  });
  zona.addEventListener('dragleave', () => zona.classList.remove('arrastrando'));
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    zona.classList.remove('arrastrando');
    agregarFotos(e.dataTransfer.files);
  });

  cargarCatalogo();
}

iniciar();

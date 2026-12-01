// Lógica del navegador. Aquí NO hay credenciales: todo pasa por las rutas /api del servidor.

import { calcularPlan, pasosDelPlan, textoCompartir, crearIcs, formatoDia, formatoHora, valorFecha } from './plan.js';

const INTERVALO_CONSULTA_MS = 1500;
const ESPERA_MAXIMA_MS = 90_000;
const LADO_MAXIMO_PX = 1600;
const LARGO_MAXIMO_DATA_URL = 1_300_000; // margen bajo el límite de 1 MB recomendado por Replicate

const $ = (id) => document.getElementById(id);

const estado = {
  catalogo: [],
  archivo: null,
  urlPrevia: null,
  examenes: [], // { textoOriginal, interpretacion, confianza, codigo, incluido, manual }
  intento: 0,   // permite ignorar respuestas de una lectura anterior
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

function mostrarPaso(paso) {
  const orden = ['foto', 'revision', 'indicaciones'];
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
    $(titulo).focus();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- Paso 1: foto ----------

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

function elegirArchivo(archivo) {
  if (!archivo) return;
  if (!archivo.type.startsWith('image/')) {
    mostrarError('El archivo no es una imagen. Elige una foto de la orden.');
    return;
  }
  ocultarError();
  estado.archivo = archivo;
  if (estado.urlPrevia) URL.revokeObjectURL(estado.urlPrevia);
  estado.urlPrevia = URL.createObjectURL(archivo);
  $('imagen-previa').src = estado.urlPrevia;
  $('hoja-vacia').hidden = true;
  $('vista-previa').hidden = false;
  $('acciones-foto').hidden = false;
  $('estado').hidden = true;
  $('boton-leer').focus();
}

// Reduce la foto antes de enviarla: menos datos, más rápido y más barato.
async function comprimir(archivo) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(archivo);
  } catch {
    throw new ErrorUsuario('No se pudo abrir la imagen. Prueba con una foto JPG o PNG.');
  }
  const escala = Math.min(1, LADO_MAXIMO_PX / Math.max(bitmap.width, bitmap.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(bitmap.width * escala);
  lienzo.height = Math.round(bitmap.height * escala);
  lienzo.getContext('2d').drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
  bitmap.close?.();

  for (const calidad of [0.85, 0.75, 0.65, 0.5]) {
    const dataUrl = lienzo.toDataURL('image/jpeg', calidad);
    if (dataUrl.length <= LARGO_MAXIMO_DATA_URL) return dataUrl;
  }
  throw new ErrorUsuario('La imagen sigue siendo muy grande después de comprimirla. Prueba con otra foto.');
}

async function leerOrden() {
  if (!estado.archivo) return;
  const intento = ++estado.intento;
  ocultarError();
  bloquear(true);

  try {
    marcarEtapa('preparando');
    const imagen = await comprimir(estado.archivo);

    marcarEtapa('enviando');
    const { id } = await pedirJson('/api/leer-orden', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imagen }),
    });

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
  estado.archivo = null;
  estado.examenes = [];
  if (estado.urlPrevia) URL.revokeObjectURL(estado.urlPrevia);
  estado.urlPrevia = null;
  $('archivo').value = '';
  $('imagen-previa').removeAttribute('src');
  $('hoja').classList.remove('leyendo');
  $('hoja-vacia').hidden = false;
  $('vista-previa').hidden = true;
  $('acciones-foto').hidden = true;
  $('estado').hidden = true;
  ocultarError();
  bloquear(false);
  window.speechSynthesis?.cancel();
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

  const seg = resultado.segundos ? `, ${resultado.segundos.toFixed(1)} s de procesamiento` : '';
  $('pie-tecnico').textContent = `Leído con ${resultado.modelo}${seg}.`;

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
      opciones(ex.codigo),
    );

    let marca;
    if (!ex.codigo) marca = crear('span', { class: 'marca marca-revisar', text: 'No está en el catálogo, elige el examen' });
    else if (ex.manual) marca = crear('span', { class: 'marca marca-media', text: 'Agregado a mano' });
    else marca = crear('span', { class: `marca marca-${ex.confianza}`, text: `Confianza ${ex.confianza}` });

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
        paraQue && crear('p', { class: 'examen-para-que', text: paraQue }),
      ]),
    ]);
    if (ex.manual) check.setAttribute('aria-label', examenPorCodigo(ex.codigo)?.nombre || 'Examen agregado');
    lista.append(item);
  });

  function opciones(codigo) {
    return opcionesCatalogo(codigo, 'Sin coincidencia');
  }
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

// ---------- Paso 3: indicaciones ----------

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
    ...(maximo.ayunoHoras === 0
      ? [
          crear('span', { class: 'ayuno-horas', text: 'Sin ayuno' }),
          crear('span', { class: 'ayuno-texto', text: 'Ninguno de estos exámenes requiere ayuno.' }),
        ]
      : [
          crear('span', { class: 'ayuno-horas', text: `${maximo.ayunoHoras} horas de ayuno` }),
          crear('span', {
            class: 'ayuno-texto',
            text: `Lo exige ${maximo.nombre}. Durante el ayuno puedes tomar agua.`,
          }),
        ]),
  );

  $('lista-confirmados').replaceChildren(
    ...examenes.map((e) =>
      crear('li', {}, [
        crear('strong', { text: e.nombre }),
        crear('span', { text: `, muestra de ${e.muestra.toLowerCase()}` }),
        e.paraQue && crear('p', { class: 'para-que', text: e.paraQue }),
      ]),
    ),
  );

  const conIndicaciones = examenes.filter((e) => e.indicaciones);
  $('lista-indicaciones').replaceChildren(
    ...conIndicaciones.map((e) => crear('li', {}, [crear('strong', { text: `${e.nombre}: ` }), e.indicaciones])),
  );
  $('bloque-indicaciones').hidden = conIndicaciones.length === 0;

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
}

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

function escuchar() {
  const voz = window.speechSynthesis;
  if (!voz) return;
  if (voz.speaking) {
    voz.cancel();
    $('boton-escuchar').textContent = 'Escuchar indicaciones';
    return;
  }
  const frase = new SpeechSynthesisUtterance(textoParaVoz());
  frase.lang = 'es-CL';
  frase.rate = 0.95;
  frase.onend = frase.onerror = () => ($('boton-escuchar').textContent = 'Escuchar indicaciones');
  $('boton-escuchar').textContent = 'Detener audio';
  voz.speak(frase);
}

// ---------- Inicio ----------

async function cargarCatalogo() {
  try {
    const { catalogo } = await pedirJson('/api/catalogo');
    estado.catalogo = catalogo;
    $('selector-agregar').replaceChildren(...opcionesCatalogo(null, 'Elige un examen'));
  } catch (e) {
    mostrarError('No se pudo cargar el catálogo de exámenes. Recarga la página.');
  }
}

function iniciar() {
  $('archivo').addEventListener('change', (e) => elegirArchivo(e.target.files[0]));
  $('boton-cambiar').addEventListener('click', () => $('archivo').click());
  $('boton-leer').addEventListener('click', leerOrden);
  $('boton-reintentar').addEventListener('click', () => (estado.archivo ? leerOrden() : reiniciar()));
  $('boton-agregar').addEventListener('click', agregarManual);
  $('boton-confirmar').addEventListener('click', confirmar);
  $('boton-volver').addEventListener('click', reiniciar);
  $('boton-nueva').addEventListener('click', reiniciar);
  $('boton-editar').addEventListener('click', () => {
    window.speechSynthesis?.cancel();
    mostrarPaso('revision');
  });
  $('boton-escuchar').addEventListener('click', escuchar);
  if (!('speechSynthesis' in window)) $('boton-escuchar').hidden = true;

  // Plan: por defecto, mañana a las 08:00 (horario típico de toma de muestras).
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  $('fecha-toma').value = valorFecha(manana);
  $('fecha-toma').min = valorFecha(new Date());
  $('fecha-toma').addEventListener('input', dibujarPlan);
  $('hora-toma').addEventListener('input', dibujarPlan);
  $('boton-calendario').addEventListener('click', descargarCalendario);

  // Arrastrar y soltar una foto sobre la hoja (en computador).
  const hoja = $('hoja');
  hoja.addEventListener('dragover', (e) => e.preventDefault());
  hoja.addEventListener('drop', (e) => {
    e.preventDefault();
    elegirArchivo(e.dataTransfer.files[0]);
  });

  cargarCatalogo();
}

iniciar();

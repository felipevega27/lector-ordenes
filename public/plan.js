// Plan de preparación: a partir de los exámenes confirmados y la fecha y hora
// de la toma de muestra, calcula cuándo comer por última vez y arma el texto
// para compartir y el archivo de calendario (.ics).
//
// Es un módulo sin acceso al DOM, para poder probarlo con `npm test`.

const dos = (n) => String(n).padStart(2, '0');

// "lunes 1 de diciembre"
export function formatoDia(fecha) {
  return fecha.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
}

// "08:00"
export function formatoHora(fecha) {
  return `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

// Valor para un <input type="date">: "2026-12-01"
export function valorFecha(fecha) {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

// examenes: lista de exámenes del catálogo ya confirmados.
// fecha: "AAAA-MM-DD", hora: "HH:MM" (valores de los inputs).
// Devuelve null si la fecha u hora no son válidas.
export function calcularPlan(examenes, fecha, hora) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') || !/^\d{2}:\d{2}$/.test(hora || '')) return null;
  const toma = new Date(`${fecha}T${hora}:00`);
  if (Number.isNaN(toma.getTime())) return null;

  const ayunoHoras = Math.max(0, ...examenes.map((e) => e.ayunoHoras || 0));
  const exigeAyuno = examenes.find((e) => e.ayunoHoras === ayunoHoras && ayunoHoras > 0) || null;
  const ultimaComida = ayunoHoras > 0 ? new Date(toma.getTime() - ayunoHoras * 3_600_000) : null;

  return {
    examenes,
    toma,
    ayunoHoras,
    exigeAyuno,
    ultimaComida,
    conOrina: examenes.some((e) => e.muestra === 'Orina'),
  };
}

// Pasos en orden cronológico para la línea de tiempo.
export function pasosDelPlan(plan) {
  const pasos = [];
  if (plan.ultimaComida) {
    pasos.push({
      cuando: plan.ultimaComida,
      titulo: 'Última comida',
      detalle: `Desde aquí empiezan tus ${plan.ayunoHoras} horas de ayuno. Solo puedes tomar agua.`,
    });
  }
  if (plan.conOrina) {
    pasos.push({
      etiqueta: 'Al despertar',
      titulo: 'Junta la muestra de orina',
      detalle: 'Primera orina de la mañana, en frasco estéril. Revisa las indicaciones de abajo.',
    });
  }
  pasos.push({
    cuando: plan.toma,
    titulo: 'Toma de muestra',
    detalle: 'Lleva tu orden médica y tu carnet de identidad.',
  });
  return pasos;
}

const sinParentesis = (nombre) => nombre.replace(/\s*\(.*?\)/g, '');

// Texto para WhatsApp (los * son negrita en WhatsApp).
export function textoCompartir(plan) {
  const l = ['*Preparación para mis exámenes*', `Toma de muestra: ${formatoDia(plan.toma)} a las ${formatoHora(plan.toma)}.`];
  if (plan.ultimaComida) {
    l.push(
      `Ayuno de ${plan.ayunoHoras} horas: última comida antes de las ${formatoHora(plan.ultimaComida)} del ${formatoDia(plan.ultimaComida)}. Solo se puede tomar agua.`,
    );
  } else {
    l.push('No requiere ayuno.');
  }
  l.push('', '*Exámenes:*', ...plan.examenes.map((e) => `• ${e.nombre}`));
  const conIndicaciones = plan.examenes.filter((e) => e.indicaciones);
  if (conIndicaciones.length) {
    l.push('', '*Indicaciones:*', ...conIndicaciones.map((e) => `• ${sinParentesis(e.nombre)}: ${e.indicaciones}`));
  }
  l.push('', 'Indicaciones de ejemplo: confírmalas con el laboratorio.');
  return l.join('\n');
}

// ---------- Calendario (.ics, estándar RFC 5545) ----------

// Hora local "flotante": el calendario la interpreta en la zona horaria del teléfono.
const fechaIcs = (d) =>
  `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}T${dos(d.getHours())}${dos(d.getMinutes())}00`;

const escaparIcs = (t) =>
  String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Las líneas de un .ics no deben superar 75 caracteres; se continúan con un espacio.
function plegar(linea) {
  const partes = [];
  for (let i = 0; i < linea.length; i += 70) partes.push(linea.slice(i, i + 70));
  return partes.join('\r\n ');
}

function evento({ uid, inicio, minutos, titulo, descripcion, avisoMinutos, ahora }) {
  const sello = ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@lector-ordenes`,
    `DTSTAMP:${sello}`,
    `DTSTART:${fechaIcs(inicio)}`,
    `DURATION:PT${minutos}M`,
    `SUMMARY:${escaparIcs(titulo)}`,
    `DESCRIPTION:${escaparIcs(descripcion)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escaparIcs(titulo)}`,
    `TRIGGER:-PT${avisoMinutos}M`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

export function crearIcs(plan, ahora = new Date()) {
  const id = ahora.getTime().toString(36);
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lector de ordenes medicas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (plan.ultimaComida) {
    lineas.push(
      ...evento({
        uid: `ayuno-${id}`,
        inicio: plan.ultimaComida,
        minutos: 15,
        titulo: `Última comida: empieza tu ayuno de ${plan.ayunoHoras} horas`,
        descripcion: 'Desde ahora solo puedes tomar agua hasta la toma de muestra.',
        avisoMinutos: 60,
        ahora,
      }),
    );
  }
  lineas.push(
    ...evento({
      uid: `toma-${id}`,
      inicio: plan.toma,
      minutos: 30,
      titulo: 'Toma de muestra de exámenes',
      descripcion: textoCompartir(plan).replace(/\*/g, ''),
      avisoMinutos: 60,
      ahora,
    }),
  );
  lineas.push('END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
}

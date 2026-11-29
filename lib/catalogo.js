// Catálogo de exámenes del laboratorio.
//
// IMPORTANTE: estos datos son de EJEMPLO para el prototipo académico.
// Las horas de ayuno e indicaciones deben validarse con el laboratorio real
// antes de usarse con pacientes.
//
// Cada examen tiene:
//   codigo       identificador interno
//   nombre       nombre oficial que se muestra al usuario
//   alias        formas en que los médicos suelen escribirlo (abreviaturas, variantes)
//   ayunoHoras   horas de ayuno requeridas (0 = no requiere)
//   muestra      tipo de muestra
//   indicaciones texto breve para el paciente (puede ir vacío)

export const CATALOGO = [
  { codigo: 'HEMO', nombre: 'Hemograma', alias: ['hmg', 'hgma', 'hemograma completo', 'hemograma con vhs', 'hemograma vhs', 'hg'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'VHS', nombre: 'Velocidad de sedimentación (VHS)', alias: ['vhs', 'vsg', 'velocidad de sedimentacion', 'eritrosedimentacion'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'PBQ', nombre: 'Perfil bioquímico', alias: ['pbq', 'perfil bioquimico', 'bioquimico', 'p bioquimico', 'perfil bq'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'PLIP', nombre: 'Perfil lipídico', alias: ['pl', 'plip', 'perfil lipidico', 'lipidos', 'perfil de lipidos', 'colesterol total y fracciones', 'colesterol'], ayunoHoras: 12, muestra: 'Sangre', indicaciones: 'Evitar comidas altas en grasa y alcohol el día anterior.' },
  { codigo: 'GLI', nombre: 'Glicemia', alias: ['gli', 'glicemia', 'glucosa', 'glicemia en ayunas', 'glicemia basal', 'glu'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'PTGO', nombre: 'Prueba de tolerancia a la glucosa oral', alias: ['ptgo', 'ptog', 'curva de tolerancia', 'tolerancia a la glucosa', 'curva de glicemia', 'ptg'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: 'El examen dura cerca de 2 horas; debe permanecer en reposo en la sala.' },
  { codigo: 'HBA1C', nombre: 'Hemoglobina glicosilada (HbA1c)', alias: ['hba1c', 'hb a1c', 'a1c', 'hemoglobina glicosilada', 'hemoglobina glicada', 'hbglic'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'INS', nombre: 'Insulina basal', alias: ['insulina', 'insulina basal', 'ins'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'TSH', nombre: 'TSH (hormona tiroestimulante)', alias: ['tsh', 'tirotropina', 'hormona tiroestimulante'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'T4L', nombre: 'T4 libre', alias: ['t4l', 't4 libre', 't4', 'tiroxina libre'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'T3', nombre: 'T3 total', alias: ['t3', 't3 total', 'triyodotironina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'CREA', nombre: 'Creatinina', alias: ['crea', 'creat', 'creatinina', 'creatininemia', 'crea plasmatica'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'BUN', nombre: 'Nitrógeno ureico (BUN)', alias: ['bun', 'nu', 'nitrogeno ureico', 'urea', 'uremia'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'ELP', nombre: 'Electrolitos plasmáticos', alias: ['elp', 'ela', 'electrolitos', 'electrolitos plasmaticos', 'na k cl', 'sodio potasio cloro'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'PH', nombre: 'Perfil hepático', alias: ['ph', 'p hepatico', 'perfil hepatico', 'pruebas hepaticas', 'pruebas de funcion hepatica'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'TRANS', nombre: 'Transaminasas (GOT/GPT)', alias: ['got', 'gpt', 'got gpt', 'transaminasas', 'ast', 'alt', 'ast alt'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'GGT', nombre: 'Gamma glutamil transferasa (GGT)', alias: ['ggt', 'gama gt', 'gamma gt', 'gamma glutamil'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'AU', nombre: 'Ácido úrico', alias: ['au', 'ac urico', 'acido urico', 'uricemia'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'PCR', nombre: 'Proteína C reactiva', alias: ['pcr', 'proteina c reactiva', 'prot c reactiva'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'FERR', nombre: 'Ferritina', alias: ['ferritina', 'ferr'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'VITD', nombre: 'Vitamina D (25-OH)', alias: ['vit d', 'vitamina d', '25 oh vit d', '25 oh vitamina d', '25oh d'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'B12', nombre: 'Vitamina B12', alias: ['b12', 'vit b12', 'vitamina b12', 'cobalamina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'PSA', nombre: 'Antígeno prostático específico (PSA)', alias: ['psa', 'ape', 'antigeno prostatico', 'antigeno prostatico especifico'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: 'No andar en bicicleta ni tener actividad sexual 48 horas antes.' },
  { codigo: 'BHCG', nombre: 'Subunidad beta HCG cuantitativa', alias: ['bhcg', 'b hcg', 'beta hcg', 'subunidad beta', 'hcg'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'TP', nombre: 'Tiempo de protrombina (TP/INR)', alias: ['tp', 'inr', 'tp inr', 'protrombina', 'tiempo de protrombina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: 'Si usa anticoagulantes, avise al momento de la toma.' },
  { codigo: 'TTPA', nombre: 'Tiempo de tromboplastina parcial (TTPA)', alias: ['ttpa', 'ttpk', 'ttp', 'tromboplastina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'GRUPO', nombre: 'Grupo sanguíneo y factor Rh', alias: ['grupo y rh', 'grupo rh', 'grupo sanguineo', 'grupo abo', 'abo rh'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '' },
  { codigo: 'OC', nombre: 'Orina completa', alias: ['oc', 'orina completa', 'orina', 'examen de orina', 'sedimento urinario'], ayunoHoras: 0, muestra: 'Orina', indicaciones: 'Traer la primera orina de la mañana, segundo chorro, en frasco estéril.' },
  { codigo: 'UC', nombre: 'Urocultivo', alias: ['uc', 'urocultivo', 'cultivo de orina', 'urocult'], ayunoHoras: 0, muestra: 'Orina', indicaciones: 'Aseo genital previo; avise si está tomando antibióticos.' },
  { codigo: 'CPP', nombre: 'Coproparasitológico seriado', alias: ['cpp', 'copro', 'coproparasitologico', 'copro seriado', 'parasitologico'], ayunoHoras: 0, muestra: 'Deposición', indicaciones: 'Retirar los frascos en el laboratorio; las muestras se toman en días distintos.' },
];

export function buscarPorCodigo(codigo) {
  return CATALOGO.find((e) => e.codigo === codigo) || null;
}

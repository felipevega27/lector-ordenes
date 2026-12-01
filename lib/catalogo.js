// Catálogo de exámenes del laboratorio.
//
// IMPORTANTE: estos datos son de EJEMPLO para el prototipo académico.
// Las horas de ayuno, indicaciones y explicaciones deben validarse con el
// laboratorio real antes de usarse con pacientes.
//
// Cada examen tiene:
//   codigo       identificador interno
//   nombre       nombre oficial que se muestra al usuario
//   alias        formas en que los médicos suelen escribirlo (abreviaturas, variantes)
//   ayunoHoras   horas de ayuno requeridas (0 = no requiere)
//   muestra      tipo de muestra
//   indicaciones texto breve para el paciente (puede ir vacío)
//   paraQue      explicación en lenguaje simple de qué mide el examen.
//                La escribe el equipo (no la genera la IA) para no inventar
//                información médica, y nunca interpreta resultados.

export const CATALOGO = [
  { codigo: 'HEMO', nombre: 'Hemograma', alias: ['hmg', 'hgma', 'hemograma completo', 'hemograma con vhs', 'hemograma vhs', 'hg'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Cuenta tus glóbulos rojos, glóbulos blancos y plaquetas. Sirve para detectar anemia, infecciones y otros problemas de la sangre.' },
  { codigo: 'VHS', nombre: 'Velocidad de sedimentación (VHS)', alias: ['vhs', 'vsg', 'velocidad de sedimentacion', 'eritrosedimentacion'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide qué tan rápido se depositan los glóbulos rojos. Un valor alto puede indicar inflamación en el cuerpo.' },
  { codigo: 'PBQ', nombre: 'Perfil bioquímico', alias: ['pbq', 'perfil bioquimico', 'bioquimico', 'p bioquimico', 'perfil bq'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Un grupo de mediciones en la sangre (glucosa, colesterol, ácido úrico, proteínas, entre otras) que da una visión general del metabolismo, el hígado y los riñones.' },
  { codigo: 'PLIP', nombre: 'Perfil lipídico', alias: ['pl', 'plip', 'perfil lipidico', 'lipidos', 'perfil de lipidos', 'colesterol total y fracciones', 'colesterol'], ayunoHoras: 12, muestra: 'Sangre', indicaciones: 'Evitar comidas altas en grasa y alcohol el día anterior.',
    paraQue: 'Mide el colesterol (total, HDL o “bueno” y LDL o “malo”) y los triglicéridos. Sirve para evaluar el riesgo de enfermedades del corazón.' },
  { codigo: 'GLI', nombre: 'Glicemia', alias: ['gli', 'glicemia', 'glucosa', 'glicemia en ayunas', 'glicemia basal', 'glu'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide el azúcar (glucosa) en la sangre en ayunas. Sirve para detectar o controlar la diabetes.' },
  { codigo: 'PTGO', nombre: 'Prueba de tolerancia a la glucosa oral', alias: ['ptgo', 'ptog', 'curva de tolerancia', 'tolerancia a la glucosa', 'curva de glicemia', 'ptg'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: 'El examen dura cerca de 2 horas; debe permanecer en reposo en la sala.',
    paraQue: 'Mide cómo tu cuerpo procesa el azúcar: se toma sangre antes y 2 horas después de beber una solución dulce. Sirve para detectar diabetes o prediabetes.' },
  { codigo: 'HBA1C', nombre: 'Hemoglobina glicosilada (HbA1c)', alias: ['hba1c', 'hb a1c', 'a1c', 'hemoglobina glicosilada', 'hemoglobina glicada', 'hbglic'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Muestra el promedio de azúcar en tu sangre de los últimos 2 a 3 meses. Se usa para controlar la diabetes.' },
  { codigo: 'INS', nombre: 'Insulina basal', alias: ['insulina', 'insulina basal', 'ins'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide la insulina, la hormona que regula el azúcar en la sangre. Sirve para estudiar la resistencia a la insulina.' },
  { codigo: 'TSH', nombre: 'TSH (hormona tiroestimulante)', alias: ['tsh', 'tirotropina', 'hormona tiroestimulante'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide la hormona que controla la tiroides. Es el primer examen para saber si la tiroides trabaja de más o de menos.' },
  { codigo: 'T4L', nombre: 'T4 libre', alias: ['t4l', 't4 libre', 't4', 'tiroxina libre'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide la principal hormona que produce la tiroides. Se interpreta junto con la TSH.' },
  { codigo: 'T3', nombre: 'T3 total', alias: ['t3', 't3 total', 'triyodotironina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide otra hormona de la tiroides. Complementa a la TSH y la T4 libre.' },
  { codigo: 'CREA', nombre: 'Creatinina', alias: ['crea', 'creat', 'creatinina', 'creatininemia', 'crea plasmatica'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide un desecho de los músculos que eliminan los riñones. Sirve para saber cómo están funcionando tus riñones.' },
  { codigo: 'BUN', nombre: 'Nitrógeno ureico (BUN)', alias: ['bun', 'nu', 'nitrogeno ureico', 'urea', 'uremia'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide un desecho de las proteínas que eliminan los riñones. Ayuda a evaluar cómo funcionan.' },
  { codigo: 'ELP', nombre: 'Electrolitos plasmáticos', alias: ['elp', 'ela', 'electrolitos', 'electrolitos plasmaticos', 'na k cl', 'sodio potasio cloro'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide el sodio, el potasio y el cloro de la sangre, importantes para la hidratación, los músculos y el corazón.' },
  { codigo: 'PH', nombre: 'Perfil hepático', alias: ['ph', 'p hepatico', 'perfil hepatico', 'pruebas hepaticas', 'pruebas de funcion hepatica'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Un grupo de mediciones (enzimas y bilirrubina) que muestran cómo está funcionando tu hígado.' },
  { codigo: 'TRANS', nombre: 'Transaminasas (GOT/GPT)', alias: ['got', 'gpt', 'got gpt', 'transaminasas', 'ast', 'alt', 'ast alt'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Son enzimas del hígado. Si están altas, pueden indicar que el hígado está irritado o dañado.' },
  { codigo: 'GGT', nombre: 'Gamma glutamil transferasa (GGT)', alias: ['ggt', 'gama gt', 'gamma gt', 'gamma glutamil'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Es una enzima del hígado y las vías biliares. Ayuda a evaluar el hígado.' },
  { codigo: 'AU', nombre: 'Ácido úrico', alias: ['au', 'ac urico', 'acido urico', 'uricemia'], ayunoHoras: 8, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide el ácido úrico. Un nivel alto se relaciona con la gota y con algunos cálculos en los riñones.' },
  { codigo: 'CA', nombre: 'Calcio', alias: ['ca', 'calcio', 'calcemia', 'calcio total', 'calcio serico'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide el calcio de la sangre, importante para los huesos, los músculos y los nervios.' },
  { codigo: 'PCR', nombre: 'Proteína C reactiva', alias: ['pcr', 'proteina c reactiva', 'prot c reactiva'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide una proteína que sube cuando hay inflamación o infección en el cuerpo.' },
  { codigo: 'FR', nombre: 'Factor reumatoide', alias: ['fr', 'factor reumatoide', 'factor reumatoideo', 'factor reumatoide latex', 'latex', 'ra test'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Busca un anticuerpo que aparece en algunas enfermedades reumáticas, como la artritis reumatoide.' },
  { codigo: 'FERR', nombre: 'Ferritina', alias: ['ferritina', 'ferr'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide las reservas de hierro de tu cuerpo. Sirve para estudiar las anemias.' },
  { codigo: 'VITD', nombre: 'Vitamina D (25-OH)', alias: ['vit d', 'vitamina d', '25 oh vit d', '25 oh vitamina d', '25oh d', '25 oh vitamina d total'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide la vitamina D, importante para los huesos y las defensas.' },
  { codigo: 'B12', nombre: 'Vitamina B12', alias: ['b12', 'vit b12', 'vitamina b12', 'cobalamina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide la vitamina B12, necesaria para formar glóbulos rojos y para el sistema nervioso.' },
  { codigo: 'PSA', nombre: 'Antígeno prostático específico (PSA)', alias: ['psa', 'ape', 'antigeno prostatico', 'antigeno prostatico especifico'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: 'No andar en bicicleta ni tener actividad sexual 48 horas antes.',
    paraQue: 'Mide una proteína que produce la próstata. Se usa en el control de salud de la próstata.' },
  { codigo: 'BHCG', nombre: 'Subunidad beta HCG cuantitativa', alias: ['bhcg', 'b hcg', 'beta hcg', 'subunidad beta', 'hcg'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Mide la hormona del embarazo. Sirve para confirmar un embarazo y seguir su evolución.' },
  { codigo: 'TP', nombre: 'Tiempo de protrombina (TP/INR)', alias: ['tp', 'inr', 'tp inr', 'protrombina', 'tiempo de protrombina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: 'Si usa anticoagulantes, avise al momento de la toma.',
    paraQue: 'Mide cuánto tarda en coagular la sangre. Se usa para controlar tratamientos anticoagulantes y antes de una cirugía.' },
  { codigo: 'TTPA', nombre: 'Tiempo de tromboplastina parcial (TTPA)', alias: ['ttpa', 'ttpk', 'ttp', 'tromboplastina'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Es otra medición del tiempo de coagulación de la sangre. Complementa al tiempo de protrombina.' },
  { codigo: 'GRUPO', nombre: 'Grupo sanguíneo y factor Rh', alias: ['grupo y rh', 'grupo rh', 'grupo sanguineo', 'grupo abo', 'abo rh'], ayunoHoras: 0, muestra: 'Sangre', indicaciones: '',
    paraQue: 'Identifica tu tipo de sangre (A, B, AB u O) y si eres Rh positivo o negativo.' },
  { codigo: 'OC', nombre: 'Orina completa', alias: ['oc', 'orina completa', 'orina', 'examen de orina', 'sedimento urinario'], ayunoHoras: 0, muestra: 'Orina', indicaciones: 'Traer la primera orina de la mañana, segundo chorro, en frasco estéril.',
    paraQue: 'Analiza la orina para detectar infecciones urinarias, problemas en los riñones o azúcar en la orina.' },
  { codigo: 'MALB', nombre: 'Microalbuminuria', alias: ['microalbuminuria', 'malb', 'microalbumina', 'albuminuria', 'rac', 'relacion albumina creatinina'], ayunoHoras: 0, muestra: 'Orina', indicaciones: 'Traer la primera orina de la mañana en frasco estéril.',
    paraQue: 'Detecta pequeñas cantidades de proteína en la orina, una señal temprana de daño en los riñones, sobre todo en personas con diabetes o presión alta.' },
  { codigo: 'UC', nombre: 'Urocultivo', alias: ['uc', 'urocultivo', 'cultivo de orina', 'urocult'], ayunoHoras: 0, muestra: 'Orina', indicaciones: 'Aseo genital previo; avise si está tomando antibióticos.',
    paraQue: 'Busca bacterias en la orina y qué antibiótico sirve contra ellas. Confirma una infección urinaria.' },
  { codigo: 'CPP', nombre: 'Coproparasitológico seriado', alias: ['cpp', 'copro', 'coproparasitologico', 'copro seriado', 'parasitologico'], ayunoHoras: 0, muestra: 'Deposición', indicaciones: 'Retirar los frascos en el laboratorio; las muestras se toman en días distintos.',
    paraQue: 'Busca parásitos intestinales en muestras de deposición.' },
];

export function buscarPorCodigo(codigo) {
  return CATALOGO.find((e) => e.codigo === codigo) || null;
}

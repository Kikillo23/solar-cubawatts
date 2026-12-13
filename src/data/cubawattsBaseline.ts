import {
  BudgetLineItem,
  CircuitId,
  CircuitMeta,
  EnergyFlowStage,
  LoadItem,
  OperationalPhaseId,
  PanelOption,
  PhaseMeta,
  RiskMitigationItem,
  ScalabilityScenario,
  SceneHotspotInfo,
  SwingEquipmentSpec,
  ValidationPoint,
} from '../types/solar';

export const PROJECT_METADATA = {
  title: 'Solar Cubawatts',
  location: 'Isla de Cubagua · Nueva Esparta, Venezuela',
  coordinates: '10°49′35″N 64°11′15″O',
  hspCubagua: 5.0, // Horas Sol Pico (HSP) de diseño en Cubagua
  backupHoursTarget: 36, // 36 h de respaldo (1,5 días · garantiza >24 h continuas con nevera 24 h)
  requiredInverterKw: 4.99, // Potencia total requerida de inversores según hoja de cálculo (3,495 / 0,7 = 4,9929 kW)
  systemEfficiency: 0.7557, // Relación NOCT/STC (529 W / 700 W = 0,7557) + margen de diseño
  stationName: 'Casa UDO / Estación Revolution Seaweed',
  team: ['David Varela', 'Aarón Ortiz', 'Anthony González', 'José López', 'Erwin Fermín'],
  udoAdvisor: 'Prof. Miguelis Gil',
  unimarAdvisors: ['Prof. Luis', 'Ricardo Mujica', 'Ulises Linares', 'Juan Rivas'],
  residentsBaseline: '4 fijos · hasta 8 día de abastecimiento · 7 perros',
  abraeStatus: 'Área Bajo Régimen de Administración Especial (ABRAE)',
};

export const TECHNICAL_JUSTIFICATION_DATA = {
  requiredInverterKw: 4.99,
  chosenInverterKw: 5,
  inverterNominalV: 48,
  inverterMaxPvChargeA: 100,
  inverterMpptMaxVcs: 150,
  inverterCount: 1,
  hsp: 5,
  backupHours: 36,
  panelPowerStcW: 700,
  panelPowerNoctW: 529,
  panelVmpNoctV: 37.8,
  panelImpNoctA: 14,
  panelVocNoctV: 45.4,
  panelIscNoctA: 14.91,
  panelCount: 6,
  batteryVoltageV: 48,
  batteryCapacityAh: 200,
  batteryCount: 2,
  mpptParallelArraysSupported: 6, // floor(100 / 14.91) = 6
  mpptSeriesStringsCount: 3, // floor(150 / 45.4) = 3
  mpptTotalPanelsSupported: 18, // 6 * 3 = 18
  mpptSurplusPanelsOutside: 0, // max(0, 6 - 18) = 0
};

export const CIRCUITS_META: Record<CircuitId, CircuitMeta> = {
  C1: {
    id: 'C1',
    code: 'Rama C1',
    name: 'Neveras y Cadena de Frío (24 h)',
    shortName: 'Nevera 24 h',
    breakerAmps: 20,
    wireGaugeAwg: 'AWG 12 THHN',
    colorHex: '#06B6D4',
    description:
      'Rama exclusiva para refrigeración continua 24 h con factor de arranque ×4: nevera de conservación (180 W nom. / 720 W pico · 4,32 kWh/día).',
  },
  C2: {
    id: 'C2',
    code: 'Rama C2',
    name: 'Bomba de Agua 1/2 HP',
    shortName: 'Bomba 1/2 HP',
    breakerAmps: 20,
    wireGaugeAwg: 'AWG 10 THHN',
    colorHex: '#2563EB',
    description:
      'Rama dedicada de fuerza para trasvase hídrico desde los 3 tanques norte (400 W nom. / 1.600 W pico ×4 · 0,40 kWh/día).',
  },
  C3: {
    id: 'C3',
    code: 'Rama C3',
    name: 'Luminarias LED',
    shortName: 'Luminarias',
    breakerAmps: 15,
    wireGaugeAwg: 'AWG 14 THHN',
    colorHex: '#F59E0B',
    description:
      '4 luminarias LED IP65 de 10 W distribuidas entre casa UDO, patio y muelle en L (40 W nom. · 400 Wh/día).',
  },
  C4: {
    id: 'C4',
    code: 'Rama C4',
    name: 'Tomas, Ventilación y Cargadores',
    shortName: 'Tomas y Cargadores',
    breakerAmps: 20,
    wireGaugeAwg: 'AWG 12 THHN',
    colorHex: '#D97706',
    description:
      '2 ventiladores (100 W / 400 W pico), internet 40 W (24 h), radio VHF (30 W), estación USB (120 W), reserva (500 W) y consumo fantasma (45 W).',
  },
};

export const PHASE_ORDER: OperationalPhaseId[] = ['F1', 'F2', 'F3'];

export const PHASES_META: Record<OperationalPhaseId, PhaseMeta> = {
  F1: {
    id: 'F1',
    code: 'Circuito 1',
    title: 'Circuito 1 · Luminarias, Tomas y Cargadores',
    shortTitle: 'Luminarias, Tomas y Cargadores',
    circuits: ['C3', 'C4'],
    isolationRule:
      'Agrupa iluminación LED (C3) y tomas/ventilación/cargadores USB con diferencial GFCI (C4), totalmente aislado de la nevera 24 h y la bomba de agua.',
    protectionSpec:
      'Breakers independientes C3 (15 A · AWG 14) + C4 (20 A + GFCI marino · AWG 12)',
    deploymentScope:
      '4 LEDs (40 W) + 2 ventiladores (100 W) + Internet/VHF (70 W) + USB (120 W) + Reserva (500 W) + fantasma (45 W) = 875 W · 5,52 kWh/día',
    colorHex: '#F59E0B',
    phaseBudgetUsd: 350,
  },
  F2: {
    id: 'F2',
    code: 'Circuito 2',
    title: 'Circuito 2 · Nevera 24 h (Cadena de Frío Autónoma)',
    shortTitle: 'Nevera 24 h',
    circuits: ['C1'],
    isolationRule:
      'Circuito exclusivo para refrigeración continua 24 horas (víveres y muestras biológicas): ninguna falla o sobrecarga en tomas, cargadores o bomba interrumpe el frío.',
    protectionSpec: 'Breaker curva C 20 A · Cable AWG 12 THHN · Supresor transientes',
    deploymentScope:
      'Nevera de conservación 180 W nom. (720 W pico ×4 · 24 h/día) = 4,32 kWh/día',
    colorHex: '#06B6D4',
    phaseBudgetUsd: 160,
  },
  F3: {
    id: 'F3',
    code: 'Circuito 3',
    title: 'Circuito 3 · Bomba de Agua (Sistema Hídrico)',
    shortTitle: 'Bomba',
    circuits: ['C2'],
    isolationRule:
      'Alimentación separada para la bomba de agua de 1/2 HP (pico ×4 de 1.600 W), permitiendo trasvase desde los tanques sin afectar la nevera 24 h ni las luminarias.',
    protectionSpec:
      'Breaker curva C 20 A · Cable AWG 10 THHN · Protector de arranque inductivo',
    deploymentScope:
      'Bomba de agua 1/2 HP 400 W nom. (1.600 W pico ×4 · 1 h/día) = 0,40 kWh/día',
    colorHex: '#2563EB',
    phaseBudgetUsd: 165,
  },
};

export const BASELINE_LOADS: LoadItem[] = [
  {
    id: 'nevera-conservacion',
    circuitId: 'C1',
    name: 'Nevera de conservación (24 h)',
    quantity: 1,
    unitPowerW: 180,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 4,
    hoursPerDay: 24,
    enabled: true,
    notes: 'Circuito 2 · Operación continua 24 h con factor ×4 (720 W pico · 4,32 kWh/día). Cadena de frío garantizada con respaldo de 36 h.',
  },
  {
    id: 'bomba-medio-hp',
    circuitId: 'C2',
    name: 'Bomba de agua 1/2 HP',
    quantity: 1,
    unitPowerW: 400,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 4,
    hoursPerDay: 1,
    enabled: true,
    notes: 'Circuito 3 · Motor inductivo ×4 arranque (1.600 W pico · 0,40 kWh/día). Trasvase desde los 3 tanques norte.',
  },
  {
    id: 'ventiladores',
    circuitId: 'C4',
    name: 'Ventiladores de estación',
    quantity: 2,
    unitPowerW: 50,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 4,
    hoursPerDay: 10,
    enabled: true,
    notes: 'Circuito 1 (Tomas/Vent.) · 2 unidades × 50 W = 100 W nom. | 400 W pico ×4 | 1,00 kWh/día.',
  },
  {
    id: 'led-casa-patio-muelle',
    circuitId: 'C3',
    name: 'Luminarias LED casa / patio / muelle',
    quantity: 4,
    unitPowerW: 10,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 1,
    hoursPerDay: 10,
    enabled: true,
    notes: '4 puntos × 10 W = 40 W · 0,40 kWh/día. Iluminación nocturna de alta eficiencia para estación y muelle.',
  },
  {
    id: 'internet-enlace',
    circuitId: 'C4',
    name: 'Internet satelital / enlace',
    quantity: 1,
    unitPowerW: 40,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 1,
    hoursPerDay: 24,
    enabled: true,
    notes: '40 W × 24 h = 0,96 kWh/día. Operación continua 24 h para monitoreo y coordinación logística desde Cubagua.',
  },
  {
    id: 'radio-vhf',
    circuitId: 'C4',
    name: 'Radio de comunicaciones VHF',
    quantity: 1,
    unitPowerW: 30,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 1,
    hoursPerDay: 12,
    enabled: true,
    notes: '30 W × 12 h = 0,36 kWh/día. Enlace con embarcaciones, pescadores y capitanía de puerto.',
  },
  {
    id: 'estacion-usb-10',
    circuitId: 'C4',
    name: 'Estación USB (apoyo comunitario)',
    quantity: 1,
    unitPowerW: 120,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 1,
    hoursPerDay: 6,
    enabled: true,
    notes: '120 W × 6 h = 0,72 kWh/día. Carga simultánea para pescadores, cultivadores de algas y visitantes.',
  },
  {
    id: 'reserva-operativa',
    circuitId: 'C4',
    name: 'Reserva operativa y herramientas',
    quantity: 1,
    unitPowerW: 500,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 1,
    hoursPerDay: 2,
    enabled: true,
    notes: '500 W × 2 h = 1,00 kWh/día. Margen para equipos de campo, secado o carga adicional en días de abastecimiento.',
  },
  {
    id: 'consumo-fantasma',
    circuitId: 'C4',
    name: 'Consumo fantasma (inversor en vacío + cargadores)',
    quantity: 1,
    unitPowerW: 45,
    demandFactor: 1,
    voltageAc: 110,
    surgeFactor: 1,
    hoursPerDay: 24,
    enabled: true,
    isPhantom: true,
    notes: '45 W × 24 h = 1,08 kWh/día. Autoconsumo continuo del inversor SPI 5 kW y fuentes standby.',
  },
];

export const SWING_PANEL_CATALOG: PanelOption[] = [
  {
    id: 'swing-700w',
    label: 'Swing Energy 700 W STC (529 W NOCT · N-Type)',
    powerW: 700,
    noctPowerW: 529,
    vocV: 45.4,
    vmpV: 37.8,
    iscA: 14.91,
    impA: 14.0,
    lengthMm: 2384,
    widthMm: 1303,
    unitPriceUsd: 420,
  },
  {
    id: 'swing-620w',
    label: 'Swing Energy 620 W Monocristalino N-Type (Alternativa)',
    powerW: 620,
    noctPowerW: 468,
    vocV: 49.8,
    vmpV: 41.6,
    iscA: 15.8,
    impA: 14.9,
    lengthMm: 2382,
    widthMm: 1134,
    unitPriceUsd: 225,
  },
  {
    id: 'swing-715w',
    label: 'Referencia 715 W Catálogo 2026',
    powerW: 715,
    noctPowerW: 540,
    vocV: 51.8,
    vmpV: 43.4,
    iscA: 17.6,
    impA: 16.5,
    lengthMm: 2384,
    widthMm: 1303,
    unitPriceUsd: 420,
  },
];

export const BASELINE_EQUIPMENT: SwingEquipmentSpec = {
  panelCount: 6,
  seriesCount: 3,
  parallelStrings: 2,
  selectedPanelId: 'swing-700w',
  inverterModel: 'Swing Energy SPI 5 kW Off-Grid (48 V · MPPT Interno 100 A / 150 V)',
  inverterNominalW: 5000,
  inverterSurgeW: 15000,
  inverterVoltageAc: 110,
  inverterUnitPriceUsd: 1565, // Catálogo Swing Energy pág. 29
  batteryModel: 'Batería de Litio Rack LiFePO4 48 V / 200 Ah (9,60 kWh c/u · 200 A BMS)',
  batteryCount: 2,
  batteryUnitVoltageV: 48,
  batteryUnitAh: 200,
  batteryDodLimit: 0.8,
  batteryUnitPriceUsd: 2915, // Precio oficial Catálogo Swing Energy pág. 25 ($2.915 c/u)
  mpptModel: 'Controlador Solar MPPT 100 A / 150 V (6 arreglos × 3 strings = 18 paneles máx.)',
  mpptMaxAmps: 100,
  mpptMaxVoc: 150,
  mpptUnitPriceUsd: 380, // Catálogo Swing Energy pág. 37
  enclosureRating: 'Gabinetes herméticos IP65 resistentes a salinidad marina',
  dcCableSpec: 'Cable solar H1Z2Z2-K 6 mm² doble aislamiento UV/salino',
  fastenerSpec: 'Tornillería estructural y perfilería en acero inoxidable AISI 316',
  groundingStandard: 'Puesta a tierra física con barra Copperweld bajo norma COVENIN 200',
};

export const UNIFILAR_CONDUCTORS = [
  {
    segment: 'Arreglo PV 3S2P (6× 700 W STC / 529 W NOCT) → Combinadora IP65',
    voltage: '113,4 Vmp / 136,2 Voc DC (< 150 Vcs máx.)',
    current: '28,0 A Imp / 29,82 A Isc (2 strings en paralelo)',
    conductor: 'H1Z2Z2-K 6 mm² (rojo/negro)',
    protection: '2× Fusibles gPV 20 A por string + Seccionador DC 1000V 40A + SPD DC Tipo II (1000 V)',
    standard: 'EN 50618 / IEC 62930',
  },
  {
    segment: 'Combinadora IP65 → MPPT Interno 100 A / 150 V',
    voltage: '113,4 Vmp / 136,2 Voc DC (< 150 Vcs máx.)',
    current: '28,0 A entrada → 66,1 A NOCT a bus 48 V / 82,7 A diseño (×1,25 < 100 A)',
    conductor: 'H1Z2Z2-K 10 mm² / AWG 8',
    protection: 'Breaker DC bipolar 63 A + SPD DC Tipo II (150 V) / Breaker DC 125 A salida a barra',
    standard: 'COVENIN 200 / NEC 690',
  },
  {
    segment: 'Banco 2× LiFePO4 48 V / 200 Ah (1S2P) ↔ Inversor SPI 5 kW',
    voltage: '48 V DC nominal · 400 Ah (19,20 kWh nom. / 15,36 kWh útiles · 36 h)',
    current: '104 A nominal / 400 A BMS paralelo máx.',
    conductor: 'Cable flexible cobre estañado AWG 2/0 + barras paralelo',
    protection: 'Breaker DC moldeado (MCCB) 125 A – 150 A + Barra colectora cobre',
    standard: 'COVENIN 200 / UL 1741',
  },
  {
    segment: 'Inversor SPI 5 kW → Tablero AC 110/120 V (3 Circuitos · 4 Ramas)',
    voltage: '110/120 V AC / 60 Hz monofásico',
    current: '13,2 A nominal / 31,8 A pico arranque (3.495 W)',
    conductor: 'THHN cobre AWG 8 (acometida) + SPD AC Tipo II (120 V)',
    protection: 'Breaker principal 50 A + SPD AC II + GFCI 30 mA + Cto. 1 [C3(15A)+C4(20A)], Cto. 2 [C1(20A C)], Cto. 3 [C2(20A C)]',
    standard: 'COVENIN 200 Sec. 210/240',
  },
  {
    segment: 'Sistema de Puesta a Tierra (Estructura + Gabinete + AC)',
    voltage: 'Equipotencialidad 0 V',
    current: 'Falla a tierra < 5 Ω objetivo',
    conductor: 'Cobre desnudo AWG 6 + cable verde THHN',
    protection: 'Barra Copperweld 5/8" × 2,4 m en pozo con conector bronce/inox 316',
    standard: 'COVENIN 200 Sec. 250',
  },
];

export const INITIAL_VALIDATION_POINTS: ValidationPoint[] = [
  {
    id: 'val-1',
    indexLabel: '01',
    title: 'Inversor 5 kW (4,99 kW req.), 36 h de respaldo y nevera 24 h (10,24 kWh/día)',
    advisorFocus: 'Revisión técnica (Prof. Luis, Ricardo Mujica, Ulises Linares y Juan Rivas) + Prof. Miguelis Gil',
    engineeringCriterion:
      'Validar la selección de 1 inversor de 5 kW (48 V · MPPT 100 A / 150 V) frente a los 4,99 kW requeridos (3,495 kW pico / 0,7), soportando nevera 24 h (4,32 kWh/día) y 36 horas de respaldo continuo (>24 h) con 2 baterías LiFePO4 48 V / 200 Ah (19,20 kWh nom. / 15,36 kWh útiles).',
    currentMetrics: '4,99 kW req. → 5 kW elegido · 36 h respaldo · 2× 48 V / 200 Ah (19,20 kWh)',
    status: 'en_revision',
    reviewerNote:
      'Holgura de arranque 4,29× sobre 3.495 W pico calculados y cobertura solar del 155% con 6 paneles (3S2P) a 5 HSP.',
  },
  {
    id: 'val-2',
    indexLabel: '02',
    title: 'Arreglo 3S2P (6 × 700 W STC / 529 W NOCT) y límite MPPT Interno (18 paneles máx.)',
    advisorFocus: 'Validación eléctrica de ingeniería — Diagrama unifilar y protecciones',
    engineeringCriterion:
      'Verificar que el controlador MPPT interno (100 A / 150 Vcs) soporta hasta 3 paneles en serie (150 / 45,4 Voc = 3) × 6 arreglos en paralelo (100 / 14,91 Isc = 6) = 18 paneles máximos. Por simetría de strings se instalan 6 paneles en 3S2P (113,4 Vmp / 136,2 Voc · 29,82 A Isc), con 0 sobrantes y 0 MPPT externos.',
    currentMetrics: '6 × 700 W STC (3S2P: 136,2 Voc · 29,82 A Isc) · 18 máx. · 0 sobrantes',
    status: 'en_revision',
    reviewerNote:
      'Generación de 15,87 kWh/día (+55% margen) para recargar el banco doble de 19,20 kWh con 66,1 A NOCT (< 100 A).',
  },
  {
    id: 'val-3',
    indexLabel: '03',
    title: 'Renovación de techo Galvalume ABRAE y maqueta digital satelital',
    advisorFocus: 'Normativa ambiental ABRAE y rehabilitación de cubierta UDO',
    engineeringCriterion:
      'Sustentar ante la coordinación ambiental (ABRAE) y dirección UDO la sustitución de las láminas de zinc oxidadas por una cubierta ligera Galvalume/Aluzinc con anclajes de aluminio y acero inoxidable AISI 316 sin vaciados de concreto, integrando los 6 paneles de 700 W STC (3S2P) sobre la casa UDO.',
    currentMetrics: '0 m³ concreto vaciado · Techo Galvalume renovado · 6 paneles 3S2P · AISI 316',
    status: 'en_revision',
    reviewerNote:
      'Cubierta renovada reduce peso muerto y sella filtraciones; matriz simétrica 3×2 (3S2P) sin perforar suelo.',
  },
  {
    id: 'val-4',
    indexLabel: '04',
    title: 'Arquitectura por 3 Circuitos Separados (Cto. 1 Lum/Tomas · Cto. 2 Nevera 24h · Cto. 3 Bomba)',
    advisorFocus: 'Selectividad operativa y aislamiento de fallas por circuito',
    engineeringCriterion:
      'Confirmar la separación física e independencia total en 3 Circuitos: Circuito 1 Luminarias, Tomas y Cargadores (C3 15A + C4 20A GFCI), Circuito 2 Nevera 24 h (C1 20A curva C) y Circuito 3 Bomba de Agua 1/2 HP (C2 20A curva C), garantizando que nada interrumpa la refrigeración continua.',
    currentMetrics: 'Cto. 1: 875 W (5,52 kWh) · Cto. 2: 180 W 24h (4,32 kWh) · Cto. 3: 400 W (0,40 kWh)',
    status: 'en_revision',
    reviewerNote:
      'Permite aislar tomas/cargadores o la bomba 1/2 HP en mantenimiento sin apagar la nevera de 24 h.',
  },
];

export const SCALABILITY_SCENARIOS: ScalabilityScenario[] = [
  {
    id: 'udo-base',
    title: 'Base: Casa UDO / Revolution Seaweed',
    subtitle: 'Estación científica, refrigeración 24 h y respaldo autónomo de 36 h',
    residentsRange: '4 residentes fijos · 8 día abastecimiento · 7 perros',
    dailyEnergyKwh: 10.24,
    nominalLoadW: 1455,
    peakLoadW: 3495,
    recommendedPanels620W: 6,
    arrayTopology: '3S2P (6× 700 W STC · 4,20 kWp · 3,17 kW NOCT)',
    inverterConfig: '1× 5 kW 48 V (Req. 4,99 kW)',
    batteryBank48VCount: 2,
    mpptConfig: '1× MPPT Interno 100 A / 150 V (6 de 18 paneles · 0 ext.)',
    pergolaFootprintM2: 18.6,
    abraeNotes: 'Techo renovado Galvalume con fijación sin concreto; 100% desmontable bajo lineamientos ABRAE.',
    keyLoads: [
      'Circuito 2: Nevera 24 h continua (180 W · 4,32 kWh/día) · Circuito 3: Bomba 1/2 HP (400 W)',
      'Circuito 1: 4 LEDs 10 W casa/patio/muelle + 2 ventiladores 50 W',
      'Circuito 1: Internet 40 W (24 h) + Radio VHF 30 W + Estación USB 120 W',
    ],
  },
  {
    id: 'campamento-eco',
    title: 'Escala 1: Campamento Eco-Turístico Costero',
    subtitle: 'Módulos livianos temporales para ecoturismo y buceo responsable',
    residentsRange: '12–16 visitantes y guías',
    dailyEnergyKwh: 22.5,
    nominalLoadW: 3400,
    peakLoadW: 7800,
    recommendedPanels620W: 8,
    arrayTopology: '2S4P (5,60 kWp STC · 4,23 kW NOCT)',
    inverterConfig: '2× 5 kW en paralelo (10 kW)',
    batteryBank48VCount: 2,
    mpptConfig: 'MPPT Interno 100 A ×2 (8 de 36 paneles máx.)',
    pergolaFootprintM2: 24.8,
    abraeNotes: 'Doble pérgola modular estilo Altura con senderos elevados sobre arena sin alterar dunas.',
    keyLoads: [
      '2 neveras de alta eficiencia + 2 bombas presurización',
      '10 ventiladores DC/AC + 20 puntos LED cálido amigable con fauna',
      'Estación de carga cámaras, drones e iluminación de muelle',
    ],
  },
  {
    id: 'posada-sostenible',
    title: 'Escala 2: Posada Sostenible Cubagua',
    subtitle: 'Arquitectura abierta tipo Altura Coastal Residences + desalinizador',
    residentsRange: '20–30 huéspedes + personal operativo',
    dailyEnergyKwh: 44.0,
    nominalLoadW: 6800,
    peakLoadW: 15200,
    recommendedPanels620W: 16,
    arrayTopology: '3S5P + 1 string (11,20 kWp STC)',
    inverterConfig: '2× 5–8 kW en paralelo/bifásico 120/240V',
    batteryBank48VCount: 4,
    mpptConfig: '16 paneles dentro del límite 18 uds. por MPPT 100 A/150 V',
    pergolaFootprintM2: 49.6,
    abraeNotes: 'Cubierta fotovoltaica sombreadora sobre patio central lastrado con piedra coralina local.',
    keyLoads: [
      'Planta desalinizadora ósmosis inversa solar diurna',
      'Cuarto de refrigeración alimentos + cocina eficiente',
      '8 habitaciones ventiladas + iluminación arquitectónica costera',
    ],
  },
  {
    id: 'centro-acopio-marino',
    title: 'Escala 3: Centro de Acopio Algas & Turismo Marino',
    subtitle: 'Infraestructura productiva comunitaria + carga eléctrica de lanchas',
    residentsRange: 'Pescadores, productores Revolution Seaweed y visitantes',
    dailyEnergyKwh: 68.5,
    nominalLoadW: 10500,
    peakLoadW: 22000,
    recommendedPanels620W: 24,
    arrayTopology: '8 grupos 3S (16,80 kWp STC)',
    inverterConfig: '3× 5 kW trifásico/paralelo (15 kW cont.)',
    batteryBank48VCount: 6,
    mpptConfig: '3× MPPT 100 A/150 V (hasta 54 paneles totales)',
    pergolaFootprintM2: 74.5,
    abraeNotes: 'Micro-red limpia libre de generadores diésel, cero derrames de combustible en área marina.',
    keyLoads: [
      'Banco de hielo / conservación marina + deshidratador solar asistido',
      'Estación de carga en muelle para motores eléctricos auxiliares',
      'Laboratorio de monitoreo de biomasa y comunicaciones VHF/satelital',
    ],
  },
];

export const HD_VISUAL_ASSETS = {
  heroDuskPanorama: '/src/assets/images/hero_dusk_pier_panorama_1796921020560.jpg',
  techRoomEnclosedDoor: '/src/assets/images/tech_room_enclosed_door_1796921019420.jpg',
  satelliteCubagua: '/src/assets/images/cubagua_aerial_render_1796919344734.jpg',
  udoRenovatedRoof: '/src/assets/images/udo_roof_solar_render_1796919345213.jpg',
  pierUsbSeaweed: '/src/assets/images/pier_usb_seaweed_render_1796919345573.jpg',
  coldPumpRoom: '/src/assets/images/cold_pump_room_render_1796919346045.jpg',
  dormsCommsRoom: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
  breaker3Phase: '/src/assets/images/breaker_3phase_render_1796919347765.jpg',
  horizonPanorama: '/src/assets/images/cubagua_horizon_panorama_1796581563357.jpg',
  swingCatalogTechwall: '/src/assets/images/swing_catalog_techwall_1796581563675.jpg',
};

export const AI_ARCHITECTURAL_RENDERS = [
  {
    src: '/src/assets/images/hero_dusk_pier_panorama_1796921020560.jpg',
    tag: 'Panorámica Tarde-Noche HD',
    title: 'Muelle en L Iluminado y Casa UDO al Anochecer',
    caption:
      'Vista panorámica de tarde-noche en Cubagua con balizas LED cálidas en todo el muelle, estación USB 10p activa, lancha y techo renovado iluminado.',
  },
  {
    src: '/src/assets/images/tech_room_enclosed_door_1796921019420.jpg',
    tag: 'Sala Técnica Cerrada + Ventilación',
    title: 'Cuarto Técnico IP65 con Puerta de Acero y Rejillas Louver',
    caption:
      'Recinto cerrado de bloques pintados con puerta abatible marina, celosías de ventilación cruzada en muro y puerta, y extractor superior.',
  },
  {
    src: '/src/assets/images/cubagua_aerial_render_1796919344734.jpg',
    tag: 'Vista Aérea Satelital IA',
    title: 'Emplazamiento Integral Cubagua · Estación UDO',
    caption:
      'Muelle en L, 5 parcelas marinas con boya roja, Casa UDO con techo Galvalume y 6 paneles 700 W STC en arreglo 3S2P, 3 tanques norte y anillo sur.',
  },
  {
    src: '/src/assets/images/udo_roof_solar_render_1796919345213.jpg',
    tag: 'Cubierta Renovada 3S2P',
    title: 'Techo Galvalume + 6 × 700 W STC (3S2P · 529 W NOCT) en Casa UDO',
    caption:
      'Sustitución de zinc oxidado por Aluzinc costero con rieles anodizados, tornillería AISI 316, lancha ARSH y combinadora IP65.',
  },
  {
    src: '/src/assets/images/swing_catalog_techwall_1796581563675.jpg',
    tag: 'Núcleo Swing 2026',
    title: 'Interior Sala Técnica: SPI 5 kW + MPPT 100A/150V + 2× 48V 200Ah',
    caption:
      'Inversor SPI 5 kW (4,99 kW req.), MPPT interno 100 A / 150 V, tablero NEMA 4X y 2 baterías Rack LiFePO4 48 V / 200 Ah (19,20 kWh · 36 h respaldo).',
  },
  {
    src: '/src/assets/images/breaker_3phase_render_1796919347765.jpg',
    tag: 'Tablero 3 Circuitos',
    title: 'Tablero AC 110/120 V · Cto. 1 Lum/Tomas · Cto. 2 Nevera 24h · Cto. 3 Bomba',
    caption:
      'Separación física en 3 circuitos con protecciones DIN independientes, diferencial GFCI marino, SPD AC II y barra de tierra COVENIN 200.',
  },
  {
    src: '/src/assets/images/cold_pump_room_render_1796919346045.jpg',
    tag: 'Circuito 2 + Circuito 3',
    title: 'Cuarto 1 · Nevera 24 h (4,32 kWh) y Bomba 1/2 HP',
    caption:
      'Nevera continua 24 h en Circuito 2 (180 W / 720 W pico) y bomba de trasvase 1/2 HP en Circuito 3 (400 W / 1.600 W pico) conectada a los 3 tanques.',
  },
  {
    src: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
    tag: 'Circuito 1 · Interior',
    title: 'Cuartos 2 y 3 · Dormitorios, 2 Ventiladores y Comms VHF',
    caption:
      'Iluminación LED eficiente (4 × 10 W · C3) + 2 ventiladores (100 W), enlace satelital 40 W (24 h) y radio VHF marino con GFCI en Circuito 1 (C4).',
  },
  {
    src: '/src/assets/images/pier_usb_seaweed_render_1796919345573.jpg',
    tag: 'Circuito 1 · Muelle y Algas',
    title: 'Muelle en L, Iluminación LED y Estación USB (120 W)',
    caption:
      'Apoyo limpio para pescadores y cultivadores de Revolution Seaweed frente a las 5 parcelas marinas sin planta a combustible.',
  },
];

export const SCENE_HOTSPOTS: Record<string, SceneHotspotInfo> = {
  pergola: {
    id: 'pergola',
    title: 'Techo Renovado Galvalume + Arreglo Solar 3S2P (6 uds.)',
    subtitle: '6 × Swing Energy 700 W STC (529 W NOCT · 3S2P) + Materiales Galvalume + Rieles/Inox + Mano de Obra',
    cameraPreset: 'pergola',
    phaseLabel: 'Núcleo Solar · Cubierta 3S2P',
    budgetUsd: 4250,
    budgetBreakdown: [
      { item: '6 × Paneles 700 W STC / 529 W NOCT en 3S2P ($420 c/u)', priceUsd: 2520 },
      { item: 'Materiales Techo (12 láminas Galvalume cal. 24 + correas + sellador)', priceUsd: 920 },
      { item: 'Rieles aluminio AL6005-T5 + Clamps + Tornillería Inox AISI 316', priceUsd: 290 },
      { item: 'Mano de obra especializada techo, retiro zinc y montaje 3S2P', priceUsd: 520 },
    ],
    previewImageUrl: '/src/assets/images/udo_roof_solar_render_1796919345213.jpg',
    specs: [
      { label: 'Módulos FV (3S2P)', value: '6 × 700 W STC (529 W NOCT · 4,20 kWp)' },
      { label: 'Parámetros 3S2P', value: '113,4 Vmp / 136,2 Voc · 28,0 A Imp / 29,82 A Isc' },
      { label: 'Generación 5 HSP', value: '15,87 kWh/día (155% vs. 10,24 kWh)' },
      { label: 'Capacidad MPPT', value: '6 de 18 paneles máx. (0 sobrantes · 12 libres)' },
    ],
    abraeNote:
      'Reemplaza las láminas de zinc oxidadas por una cubierta sellada ligera Galvalume con matriz simétrica 3S2P (2 strings × 3 en serie) y cero concreto en suelo ABRAE.',
  },
  cabinet: {
    id: 'cabinet',
    title: 'Sala Técnica Cerrada IP65 (Puerta + Ventilación)',
    subtitle: '1 × SPI 5 kW ($1.565) + 2 × Rack LiFePO4 48V 200Ah ($5.830) + MPPT 100A ($380) + Cables/Breakers',
    cameraPreset: 'cabinet',
    phaseLabel: 'Núcleo Solar · Respaldo 36 h (>24 h)',
    budgetUsd: 9140,
    budgetBreakdown: [
      { item: '2 × Baterías Rack LiFePO4 48 V / 200 Ah ($2.915 c/u · Catálogo Swing pág. 25)', priceUsd: 5830 },
      { item: '1 × Inversor Híbrido Swing SPI 5 kW (Catálogo Swing pág. 29)', priceUsd: 1565 },
      { item: '1 × Controlador Solar MPPT 100 A / 150 V (Catálogo Swing pág. 37)', priceUsd: 380 },
      { item: 'Cables completos (Solar 6 mm² Swing $330 + THHN + AWG 2/0 + PE)', priceUsd: 620 },
      { item: 'Breakers DC/AC + Combinadora IP65 + Gabinete DC + Tablero 3 Circuitos NEMA 4X', priceUsd: 580 },
      { item: 'Puesta a Tierra Física COVENIN 200 (2× Copperweld + Barra Cu)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/tech_room_enclosed_door_1796921019420.jpg',
    specs: [
      { label: 'Inversor elegido', value: '1 × 5 kW · 48 V (Req. 4,99 kW)' },
      { label: 'MPPT interno', value: '100 A / 150 Vcs (18 máx. · 0 ext.)' },
      { label: 'Banco doble 1S2P', value: '2 × 48 V / 200 Ah (19,20 kWh · 36 h respaldo)' },
      { label: 'Tierra física', value: 'Barra Cu equipotencial + Copperweld < 5 Ω' },
    ],
    abraeNote:
      'Recinto cerrado con puerta de seguridad, ventilación cruzada y banco doble 1S2P (15,36 kWh útiles @ 80% DoD) que garantiza 36 horas de respaldo continuo.',
  },
  protection: {
    id: 'protection',
    title: 'Breakers, Cables Marinos y Puesta a Tierra',
    subtitle: 'Combinadora PV IP65 + Gabinete DC (63A/125A/MCCB) + Tablero 3 Ctos. + Cableado + Tierra',
    cameraPreset: 'protection',
    phaseLabel: 'Protección y Cableado · COVENIN 200',
    budgetUsd: 1365,
    budgetBreakdown: [
      { item: 'Cables H1Z2Z2-K 6/10 mm², AWG 2/0 estañado, THHN 3 Ctos. y PE AWG 6', priceUsd: 620 },
      { item: 'Breakers DC/AC (gPV 20A, 63A, 125A, MCCB, Main 50A, GFCI, C1–C4)', priceUsd: 580 },
      { item: 'Puesta a Tierra Física (Barra Cu + 2× Copperweld + registros)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/breaker_3phase_render_1796919347765.jpg',
    specs: [
      { label: 'Protección PV Techo', value: 'Fusibles gPV 20 A + Secc. 1000V 40A + SPD II' },
      { label: 'Breakers DC 48 V', value: 'PV IN 63A · MPPT 125A · MCCB 125A + SPD 150V' },
      { label: 'Breakers AC 110/120 V', value: 'Main 50A + GFCI 30mA + SPD AC + C1–C4' },
      { label: 'Cables y Tierra', value: 'H1Z2Z2-K + AWG 2/0 + THHN + Copperweld < 5 Ω' },
    ],
    abraeNote:
      'Aterramiento equipotencial de estructura Galvalume, marco de los 6 paneles 3S2P, SPDs PV/DC/AC, chasis SPI/MPPT, rack doble de baterías y neutro/tierra COVENIN 200.',
  },
  breakerPanel: {
    id: 'breakerPanel',
    title: 'Tablero AC 110/120 V · 3 Circuitos Separados',
    subtitle: 'Main 50A + GFCI 30mA + SPD AC + Cto. 1 Lum/Tomas · Cto. 2 Nevera 24h · Cto. 3 Bomba 1/2 HP',
    cameraPreset: 'breakerPanel',
    phaseLabel: 'Circuitos 1, 2 y 3 (4 Ramas)',
    budgetUsd: 675,
    budgetBreakdown: [
      { item: 'Circuito 1 · Luminarias, Tomas y Cargadores (C3 15A + C4 20A GFCI)', priceUsd: 350 },
      { item: 'Circuito 2 · Nevera 24 h (C1: Breaker 20 A curva C)', priceUsd: 160 },
      { item: 'Circuito 3 · Bomba de Agua 1/2 HP (C2: Breaker 20 A curva C)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/breaker_3phase_render_1796919347765.jpg',
    specs: [
      { label: 'Main + Seguridad', value: 'Main 50 A + GFCI 30 mA + SPD AC Tipo II' },
      { label: 'Circuito 1 · Lum/Tomas/USB', value: 'C3 (15 A · 40 W) + C4 (20 A GFCI · 835 W)' },
      { label: 'Circuito 2 · Nevera 24 h', value: 'C1 (180 W × 24 h · 720 W pico · 20 A C)' },
      { label: 'Circuito 3 · Bomba 1/2 HP', value: 'C2 (400 W × 1 h · 1.600 W pico · 20 A C)' },
    ],
    abraeNote:
      'Tablero NEMA 4X con palancas DIN físicas por circuito, barra de tierra de cobre conectada a la red equipotencial y aislamiento total para la nevera 24 h.',
  },
  roomCold: {
    id: 'roomCold',
    title: 'Cuarto 1 · Nevera 24 h (Cto. 2) y Bomba Hídrica (Cto. 3)',
    subtitle: 'Refrigeración continua 24 h (respaldo 36 h) + Bomba 1/2 HP desde 3 tanques norte',
    cameraPreset: 'roomCold',
    phaseLabel: 'Circuito 2 (C1 Nevera 24 h) + Circuito 3 (C2 Bomba)',
    budgetUsd: 325,
    budgetBreakdown: [
      { item: 'Rama AC Circuito 2 Nevera 24 h (Breaker Curva C 20 A + AWG 12 THHN)', priceUsd: 160 },
      { item: 'Rama AC Circuito 3 Bomba 1/2 HP (Breaker Curva C 20 A + AWG 10 THHN)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/cold_pump_room_render_1796919346045.jpg',
    specs: [
      { label: 'Circuito 2 · Nevera 24 h', value: '180 W nom. / 720 W pico (24 h = 4,32 kWh)' },
      { label: 'Circuito 3 · Bomba 1/2 HP', value: '400 W nom. / 1.600 W pico (1 h = 0,40 kWh)' },
      { label: 'Consumo Cto. 2 + Cto. 3', value: '4.320 Wh (Cto. 2) + 400 Wh (Cto. 3) / día' },
      { label: 'Aislamiento y Respaldo', value: 'Breakers independientes · 36 h autonomía banco' },
    ],
    abraeNote:
      'La refrigeración continua 24 h cuenta con circuito exclusivo Cto. 2 y respaldo de 36 h (2× LiFePO4 48 V/200 Ah) para conservar alimentos y muestras sin cortes.',
  },
  roomDorms: {
    id: 'roomDorms',
    title: 'Cuarto 2 · Dormitorios, Luminarias y 2 Ventiladores',
    subtitle: 'Descanso optimizado para 4 residentes fijos (8 día de abastecimiento) y patio',
    cameraPreset: 'roomDorms',
    phaseLabel: 'Circuito 1 · Luminarias (C3) y Ventilación (C4)',
    budgetUsd: 195,
    budgetBreakdown: [
      { item: 'Rama Circuito 1 Iluminación LED 4×10 W (C3)', priceUsd: 90 },
      { item: 'Rama Circuito 1 Ventilación 2×50 W y tomas dormitorios (C4 GFCI)', priceUsd: 105 },
    ],
    previewImageUrl: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
    specs: [
      { label: 'Ventiladores estación', value: '2 × 50 W = 100 W (400 W pico ×4)' },
      { label: 'Iluminación LED C3', value: '4 luminarias × 10 W = 40 W (0,40 kWh/d)' },
      { label: 'Consumo ventilación', value: '1.000 Wh/día (10 h/día)' },
      { label: 'Confort térmico', value: 'Techo Galvalume reflectivo + 2 ventiladores' },
    ],
    abraeNote:
      'Iluminación eficiente (4 × 10 W) y 2 ventiladores operan en Circuito 1 con protecciones C3 (15 A) y C4 (20 A GFCI), priorizando la autonomía de 36 h.',
  },
  roomComms: {
    id: 'roomComms',
    title: 'Cuarto 3 · Sala de Monitoreo, VHF y Tomas',
    subtitle: 'Enlace satelital 40 W (24 h), Radio VHF marino 30 W y tomas de laboratorio UDO',
    cameraPreset: 'roomComms',
    phaseLabel: 'Circuito 1 · Tomas y Cargadores (C4 GFCI)',
    budgetUsd: 155,
    budgetBreakdown: [
      { item: 'Sub-tablero GFCI Circuito 1 + Tomas marinas + Canalización', priceUsd: 155 },
    ],
    previewImageUrl: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
    specs: [
      { label: 'Internet satelital', value: '40 W × 24 h = 960 Wh/día' },
      { label: 'Radio marino VHF', value: '30 W × 12 h = 360 Wh/día' },
      { label: 'Reserva operativa', value: '500 W × 2 h = 1.000 Wh/día' },
      { label: 'Protección tomas', value: 'Breaker 20 A + Diferencial GFCI' },
    ],
    abraeNote:
      'Centraliza las comunicaciones de Revolution Seaweed con Margarita tras protección diferencial contra humedad salina.',
  },
  udoHouse: {
    id: 'udoHouse',
    title: 'Estación UDO / Granja Kappaphycus (Escena Satelital)',
    subtitle: 'Techo Galvalume 6×700W (3S2P) + Banco 2×48V 200Ah (36 h) + 3 tanques + Lancha ARSH',
    cameraPreset: 'overview',
    phaseLabel: 'Sistema Completo 3 Circuitos · Llave en Mano',
    budgetUsd: 14195,
    budgetBreakdown: [
      { item: 'Núcleo Swing Energy (6×700W 3S2P + MPPT 100A + 2×Rack 48V 200Ah + SPI 5kW)', priceUsd: 10295 },
      { item: 'Techo Galvalume + Rieles/Inox + Mano de obra cubierta y montaje', priceUsd: 1730 },
      { item: 'Cables H1Z2Z2-K/THHN + Breakers DC/AC IP65 + Tierra COVENIN 200', priceUsd: 1365 },
      { item: 'LEDs IP65 + Estación USB 120 W + Flete Marítimo y Comisionamiento', priceUsd: 805 },
    ],
    previewImageUrl: '/src/assets/images/cubagua_aerial_render_1796919344734.jpg',
    specs: [
      { label: 'Generación 3S2P', value: '6 × 700 W STC (15,87 kWh/día · 155%)' },
      { label: 'Respaldo 36 h', value: '2 × 48 V / 200 Ah (19,20 kWh · >24 h)' },
      { label: 'Cultivo marino', value: '5 parcelas Kappaphycus alvarezii' },
      { label: 'Inversión total', value: '$14.195 USD (Catálogo Swing Energy)' },
    ],
    abraeNote:
      'Recrea fielmente el emplazamiento costero real de Cubagua con cubierta renovada (6 paneles 3S2P), respaldo de 36 h para nevera 24 h y cero concreto en suelo.',
  },
  dock: {
    id: 'dock',
    title: 'Muelle en L, 5 Parcelas de Algas y Estación USB (120 W)',
    subtitle: 'Iluminación nocturna (C3) y carga comunitaria para pescadores (C4) — Circuito 1',
    cameraPreset: 'dock',
    phaseLabel: 'Circuito 1 · Luminarias (C3) + Cargadores USB (C4)',
    budgetUsd: 265,
    budgetBreakdown: [
      { item: 'Estación USB IP65 (120 W · 6 h/día · Pescadores · C4)', priceUsd: 145 },
      { item: '4 Luminarias LED marinas IP65 10 W (Casa UDO + Muelle en L · C3)', priceUsd: 120 },
    ],
    previewImageUrl: '/src/assets/images/pier_usb_seaweed_render_1796919345573.jpg',
    specs: [
      { label: 'Apoyo comunitario', value: 'Estación USB 120 W × 6 h = 720 Wh/día (C4)' },
      { label: 'Seguridad muelle', value: 'Luminarias LED marinas IP65 10 W en C3' },
      { label: 'Cultivo marino', value: '5 parcelas Revolution Seaweed en bahía' },
      { label: 'Energía limpia', value: '100% Off-Grid · Cero ruido/diésel' },
    ],
    abraeNote:
      'Brinda soporte energético limpio a pescadores locales y cultivadores de algas junto al muelle en L sin plantas a gasolina.',
  },
};

export const SITE_PHOTOS = [
  {
    src: '/assets/aistudio/IMG-20261205-WA0041_2ada067d.jpg',
    title: 'Escena satelital real: bahía turquesa, 5 parcelas, muelle en L, 3 tanques y anillo',
    caption:
      'Referencia satelital directa de Revolution Seaweed en Cubagua utilizada para recrear la ensenada sur, morro ocre, sendero rojizo, parcelas marinas, 3 tanques norte y anillo circular.',
  },
  {
    src: '/assets/aistudio/WhatsApp_Image_2026-12-04_at_9.32.37_PM_9104e536.jpeg',
    title: 'Condición previa del techo UDO, lancha ARSH 106-23 y tanque azul',
    caption:
      'Evidencia en sitio del zinc oxidado previo que se sustituye por un techo renovado Galvalume/Aluzinc para soportar los 6 paneles solares 700 W STC (3S2P).',
  },
  {
    src: '/assets/aistudio/WhatsApp_Image_2026-12-04_at_9.48.37_PM_d5025954.jpeg',
    title: 'Línea de costa y aguas turquesas someras en Isla de Cubagua',
    caption:
      'Referencia geográfica satelital complementaria de la pendiente costera, barra arenosa somera y plataforma del sitio.',
  },
];

export const BUDGET_LINE_ITEMS: BudgetLineItem[] = [
  {
    id: 'bom-panels',
    category: 'Generación Solar',
    equipment: 'Panel Solar TOPCon N-Type 700 W STC (529 W NOCT · Arreglo 3S2P · Swing pág. 33)',
    explicitSpec:
      '6 módulos 700 W STC en arreglo simétrico 3S2P (2 strings × 3 en serie · 2384×1303×35 mm) operando a 529 W NOCT (113,4 Vmp / 136,2 Voc · 28,0 A Imp / 29,82 A Isc → 4,20 kWp STC / 3,17 kW NOCT). 0 sobrantes.',
    feedsWhat:
      'Cosecha primaria de 15,87 kWh/día con 5 HSP de diseño en Cubagua (6 × 529 W × 5 HSP = 15,87 kWh/día), cubriendo el 155% de la demanda diaria (10,24 kWh/día) para recargar holgadamente el banco doble.',
    quantity: 6,
    unit: 'uds.',
    unitPriceUsd: 420,
    marineProtection: 'Vidrio templado AR + caja IP68 + marco anodizado 25 años garantía.',
  },
  {
    id: 'bom-mppt',
    category: 'Conversión y Almacenamiento',
    equipment: 'Controlador Solar MPPT 100 A / 150 V (Catálogo Swing pág. 37)',
    explicitSpec:
      '12/24/48 V Auto · 100 A carga máx. · 150 V FV máx. (590×425×365 mm). Soporta hasta 3 paneles/string (150/45,4 = 3) × 6 arreglos en paralelo (100/14,91 = 6) = 18 paneles máx. (12 libres · 0 MPPT externos).',
    feedsWhat:
      'Regula la energía del arreglo 3S2P (136,2 Voc < 150 Vcs · 66,1 A NOCT / 82,7 A diseño < 100 A) hacia el bus DC de 48 V protegiendo las 2 baterías LiFePO4.',
    quantity: 1,
    unit: 'ud.',
    unitPriceUsd: 380,
    marineProtection: 'Instalado dentro de gabinete hermético IP65 ventilado con filtro anti-salitre.',
  },
  {
    id: 'bom-batteries',
    category: 'Conversión y Almacenamiento',
    equipment: 'Batería de Litio (Rack) LiFePO4 48 V / 200 Ah (Catálogo Swing pág. 25)',
    explicitSpec:
      '2 unidades modulares Rack 48 V / 200 Ah en paralelo (1S2P = 48 V / 400 Ah) = 19,20 kWh nominales (15,36 kWh útiles al 80% DoD, >6.000 ciclos). Dimensionadas exactamente para 36 horas de respaldo.',
    feedsWhat:
      'Garantiza 36 horas continuas de autonomía (>24 h) sin electricidad externa para la nevera 24 h (4,32 kWh/día), internet 24 h, radio VHF, 2 ventiladores y 4 LEDs.',
    quantity: 2,
    unit: 'uds.',
    unitPriceUsd: 2915,
    marineProtection: 'Celdas selladas LiFePO4 en rack metálico doble sin emisión de gases ácidos corrosivos.',
  },
  {
    id: 'bom-inverter',
    category: 'Conversión y Almacenamiento',
    equipment: 'Inversor Híbrido Swing SPI Series 5 kW (Catálogo Swing pág. 29)',
    explicitSpec:
      '1 unidad de 5 kW elegida frente a 4,99 kW requeridos (3,495 kW / 0,7 · FP 1 · 110/120V y 220/240V · 50/60 Hz). Onda senoidal pura · Rango pico 20 ms: 15.000 W vs. 3.495 W calculados (×4).',
    feedsWhat:
      'Energiza el tablero AC 110/120 V completo en 3 circuitos: Cto. 1 (4 LED + 2 ventiladores + comms + USB 120 W + reserva), Cto. 2 (nevera 24 h 180W/720W) y Cto. 3 (bomba 1/2 HP 400W/1600W).',
    quantity: 1,
    unit: 'ud.',
    unitPriceUsd: 1565,
    marineProtection: 'Tarjetas con recubrimiento conformal anti-humedad salina dentro de gabinete IP65.',
  },
  {
    id: 'bom-roof-materials',
    category: 'Estructura Lastrada ABRAE',
    equipment: 'Materiales para el Techo de los Paneles (Láminas Galvalume, Correas y Selladores)',
    explicitSpec:
      '12 láminas termo-reflectivas Aluzinc/Galvalume calibre 24 (6 m), correas estructurales galvanizadas/aluminio ligero, cumbrera, tapajuntas y sellador poliuretano marino sin vaciado de concreto.',
    feedsWhat:
      'Sustituye la cubierta de zinc oxidada creando una superficie firme, fresca y estanca para instalar los 6 paneles solares 700 W STC (3S2P) sobre Casa UDO.',
    quantity: 1,
    unit: 'lote',
    unitPriceUsd: 920,
    marineProtection: 'Recubrimiento Galvalume Al-Zn resistente a ambiente marino C5-M y alta reflexión térmica.',
  },
  {
    id: 'bom-inox316',
    category: 'Estructura Lastrada ABRAE',
    equipment: 'Rieles Solares Coplanares AL6005-T5 + Clamps y Tornillería AISI 316',
    explicitSpec:
      'Rieles de aluminio estructural AL6005-T5, clamps intermedios y terminales, arandelas neopreno EPDM y tornillería grado marino AISI 316.',
    feedsWhat:
      'Fija mecánicamente los 6 paneles de 700 W (matriz simétrica 3S2P) sobre el techo Galvalume contra ráfagas alisias (>90 km/h) sin corrosión galvánica.',
    quantity: 1,
    unit: 'kit',
    unitPriceUsd: 290,
    marineProtection: 'Acero AISI 316 con molibdeno + sellos EPDM herméticos ante niebla salina.',
  },
  {
    id: 'bom-roof-labor',
    category: 'Estructura Lastrada ABRAE',
    equipment: 'Mano de Obra Especializada para Techo y Montaje Solar en Cubagua',
    explicitSpec:
      'Cuadrilla técnica en isla (4 jornadas): desmontaje seguro del zinc oxidado, nivelación de correas, instalación de cubierta Galvalume sellada y fijación coplanar del arreglo 3S2P.',
    feedsWhat:
      'Garantiza un techo estructuralmente sano, nivelado e impermeabilizado antes de anclar la estructura solar sobre la estación UDO.',
    quantity: 1,
    unit: 'servicio',
    unitPriceUsd: 520,
    marineProtection: 'Sellado perimetral en cada fijación y torque calibrado sobre perfilería marina.',
  },
  {
    id: 'bom-cables',
    category: 'Protecciones y Cableado Marino',
    equipment: 'Cables Solares DC H1Z2Z2-K, Banco 48 V AWG 2/0, Cableado AC THHN y Tierra AWG 6',
    explicitSpec:
      'Rollo cable solar H1Z2Z2-K 6 mm² negro/rojo (Catálogo Swing $330), tramo 10 mm² MPPT, cable cobre estañado AWG 2/0 + puentes paralelo 1S2P, conductores THHN AWG 8/10/12/14 (3 circuitos) y AWG 6 verde PE en PVC Sch 40 UV.',
    feedsWhat:
      'Conecta sin caídas de tensión ni recalentamiento el arreglo 3S2P (6 paneles), la combinadora PV, el MPPT, las 2 baterías 48 V en paralelo, el inversor SPI y los 4 ramales.',
    quantity: 1,
    unit: 'lote',
    unitPriceUsd: 620,
    marineProtection: 'Aislamiento certificado UV/salitre H1Z2Z2-K, cobre estañado AWG 2/0 y conduit Schedule 40 UV.',
  },
  {
    id: 'bom-breakers',
    category: 'Protecciones y Cableado Marino',
    equipment: 'Breakers DC/AC, Caja Combinadora PV IP65, Gabinete DC y Tablero 3 Circuitos NEMA 4X',
    explicitSpec:
      'Combinadora PV IP65 (2× fusibles gPV 20A + seccionador 1000V 40A + SPD DC Tipo II); Gabinete breakers DC (63A PV, 125A MPPT, MCCB 125A baterías, SPD DC 150V); Tablero AC NEMA 4X (Main 50A + GFCI 30mA + SPD AC + breakers DIN C1 20A C, C2 20A C, C3 15A, C4 20A).',
    feedsWhat:
      'Protege cada etapa contra arcos DC, cortocircuitos, arranques inductivos y fugas a tierra, aislando independientemente Circuito 1, Circuito 2 (Nevera 24 h) y Circuito 3 (Bomba 1/2 HP).',
    quantity: 1,
    unit: 'lote',
    unitPriceUsd: 580,
    marineProtection: 'Envolventes IP65 / NEMA 4X herméticos con prensaestopas sellados contra brisa salina.',
  },
  {
    id: 'bom-grounding',
    category: 'Protecciones y Cableado Marino',
    equipment: 'Sistema de Puesta a Tierra Física COVENIN 200 (Pozos Copperweld + Barra Cu)',
    explicitSpec:
      '2× barras Copperweld 5/8" × 2,4 m, 2× registros de inspección exteriores (Casa UDO y Sala Técnica), barra equipotencial de cobre y grampas bronce/inox 316.',
    feedsWhat:
      'Drena descargas atmosféricas y fallas de aislamiento del techo Galvalume, marco de los 6 paneles 3S2P, SPDs PV/DC/AC, gabinetes IP65 y neutro/tierra del tablero AC.',
    quantity: 1,
    unit: 'sistema',
    unitPriceUsd: 165,
    marineProtection: 'Conectores bimetálicos protegidos con grasa dieléctrica anti-sulfatación marina.',
  },
  {
    id: 'bom-ac-field',
    category: 'Distribución AC y Logística',
    equipment: 'Luminarias LED Marinas (4 × 10 W), Estación USB IP65 (120 W) y Puntos de Campo',
    explicitSpec:
      '4 luminarias LED cálidas IP65 de 10 W (Casa UDO + patio + muelle en L), módulo de carga comunitario USB IP65 (120 W), tomacorrientes GFCI marinos y cajas de paso estancas.',
    feedsWhat:
      'Ilumina la estación y el muelle en L nocturno con consumo ultra-bajo (40 W · C3) y provee recarga limpia en puerto para pescadores y equipo Revolution Seaweed (120 W · C4).',
    quantity: 1,
    unit: 'lote',
    unitPriceUsd: 265,
    marineProtection: 'Cuerpo policarbonato/aluminio marino IP65 resistente a salpicadura costera.',
  },
  {
    id: 'bom-logistics',
    category: 'Distribución AC y Logística',
    equipment: 'Traslado Marítimo (Lancha Margarita–Cubagua), Conexionado Eléctrico y Comisionamiento',
    explicitSpec:
      'Flete marítimo protegido desde Margarita, tendido de cableado, armado y rotulado de breakers 3 circuitos, paralelizado de 2 baterías 48 V, prueba de tierra < 5 Ω y capacitación en sitio.',
    feedsWhat:
      'Asegura embarque libre de humedad, puesta en marcha certificada y operación autónoma de 36 h de respaldo para 4–8 residentes en Cubagua.',
    quantity: 1,
    unit: 'servicio',
    unitPriceUsd: 540,
    marineProtection: 'Embalaje marino impermeable durante el traslado y sellado final de prensaestopas.',
  },
];

export const BASELINE_BUDGET_USD = BUDGET_LINE_ITEMS.reduce(
  (sum, item) => sum + item.quantity * item.unitPriceUsd,
  0,
);

export const MARINE_RISK_MITIGATIONS: RiskMitigationItem[] = [
  {
    id: 'risk-salitre',
    riskDomain: 'Salitre y Proximidad al Mar (< 25 m de la orilla)',
    coastalThreat:
      'La brisa cargada de cloruros corroe rápidamente acero galvanizado común (visible en el techo de zinc actual de la casa UDO), bornes expuestos y conductores estándar.',
    engineeringProof:
      'Se elimina la tornillería común sustituyéndola íntegramente por Acero Inoxidable AISI 316, gabinetes herméticos IP65 con sellado de neopreno y cableado solar H1Z2Z2-K resistente a niebla salina y radiación UV.',
    quantitativeMargin: 'AISI 316 + IP65 + H1Z2Z2-K (vida útil > 20 años en zona costera)',
    longTermSustainability:
      'Mantenimiento reducido a lavado semestral con agua dulce de los paneles y revisión anual de apriete/grasa dieléctrica.',
  },
  {
    id: 'risk-abrae',
    riskDomain: 'Restricciones Ambientales ABRAE y Renovación de Cubierta UDO',
    coastalThreat:
      'Prohibición de vaciados de concreto invasivos o excavaciones profundas en Isla de Cubagua, sumado al deterioro previo de la cubierta metálica de la estación.',
    engineeringProof:
      'Renovación de cubierta con láminas ligeras Aluzinc/Galvalume y montaje coplanar de los 6 paneles en matriz 3S2P sobre rieles de aluminio con fijación AISI 316, logrando cero excavación y cero vaciado de concreto en suelo.',
    quantitativeMargin: '0 m³ de concreto vaciado · Techo renovado · 100% desmontable',
    longTermSustainability:
      'Protege el interior de la estación contra lluvias y salitre mientras permite desmontar o ampliar el arreglo fotovoltaico sin huella en el terreno.',
  },
  {
    id: 'risk-inductive',
    riskDomain: 'Picos de Arranque Inductivos y Estabilidad Eléctrica',
    coastalThreat:
      'El arranque simultáneo de nevera 24 h (180 W → 720 W), bomba de 1/2 HP (400 W → 1.600 W) y 2 ventiladores (100 W → 400 W) podría disparar inversores subdimensionados.',
    engineeringProof:
      'Dimensionamiento conservador con factor ×4 en cargas inductivas (3.495 W pico total → 4,99 kW req.) frente a un inversor SPI 5 kW capaz de entregar hasta 15.000 W pico y tablero dividido en 3 circuitos selectivos.',
    quantitativeMargin: '4,29× margen de pico (15.000 W vs 3.495 W) · MPPT 100 A / 150 V (6 de 18 paneles)',
    longTermSustainability:
      'El controlador MPPT interno (100 A / 150 V) admite hasta 6 arreglos en paralelo de 3 paneles en serie (18 paneles en total), dejando 12 paneles de margen libre para expansión.',
  },
  {
    id: 'risk-autonomy',
    riskDomain: 'Continuidad Off-Grid 24 h y Respaldo de 36 Horas',
    coastalThreat:
      'Al no existir red eléctrica en Cubagua y operar una nevera continua las 24 horas (4,32 kWh/día), un día nublado o noche larga agotaría un banco de respaldo corto.',
    engineeringProof:
      'Generación de 15,87 kWh/día (6 × 529 W NOCT × 5 HSP en arreglo 3S2P) frente a 10,24 kWh/día de demanda (155% cobertura), respaldada por 2 baterías Rack LiFePO4 48 V / 200 Ah en paralelo (19,20 kWh nom. · 15,36 kWh útiles al 80% DoD = 36 h exactas).',
    quantitativeMargin: '155% cobertura solar diaria · 36 h respaldo (>24 h) · >6.000 ciclos LiFePO4',
    longTermSustainability:
      'Las 2 baterías LiFePO4 operan más de 12–15 años conservando >80% de capacidad y recargándose por completo en un solo día soleado gracias al excedente del arreglo 3S2P.',
  },
  {
    id: 'risk-diesel',
    riskDomain: 'Sostenibilidad Ecológica y Económica vs. Planta a Combustible',
    coastalThreat:
      'Operar plantas a gasolina o diésel en Cubagua implica pagar $0,50/L en Margarita + flete de bidones en lancha (~$45/mes) + mantenimiento corrosivo (~$75–$85/mes), además de ruido y riesgo de derrame sobre las parcelas de Kappaphycus alvarezii.',
    engineeringProof:
      'Sistema 100% silencioso y libre de hidrocarburos junto al cultivo marino. Ahorra ~$2.308–$2.468/año en combustible/logística y habilita mayor cosecha de Kappaphycus seca ($200–$600/t), recuperando los $14.195 USD en ~3,0 años (o ~2,4 años exportando directo).',
    quantitativeMargin: '0 derrames sobre Kappaphycus · ~$2.468/año ahorrados vs. gasolina Margarita',
    longTermSustainability:
      'Más de +$33.500 USD de beneficio neto proyectado a 10 años en operación activa de la granja, sirviendo de modelo replicable en Nueva Esparta.',
  },
];

export const ENERGY_FLOW_STAGES: EnergyFlowStage[] = [
  {
    step: '01',
    stageTitle: 'Captación Solar',
    equipmentName: '6 × Paneles 700 W STC (529 W NOCT · Arreglo 3S2P en Techo Renovado)',
    electricalValues: '4,20 kWp STC / 3,17 kW NOCT · 113,4 Vmp / 136,2 Voc · 28,0 A Imp / 29,82 A Isc',
    protectionAndCable: 'Techo Galvalume + Tornillería AISI 316 · Cable H1Z2Z2-K 6 mm²',
    feedsTarget: 'Entrega 15,87 kWh/día promedio (5 HSP Cubagua · 155% cobertura) hacia caja combinadora.',
  },
  {
    step: '02',
    stageTitle: 'Protección String DC',
    equipmentName: 'Caja Combinadora Hermética IP65',
    electricalValues: '2 Strings 3S2P (136,2 Voc < 150 Vcs · 29,82 A Isc) · Pérdida < 1,5%',
    protectionAndCable: '2× Fusibles gPV 20 A · Seccionador DC 40 A (1000 V) · SPD DC Tipo II + Tierra COVENIN 200',
    feedsTarget: 'Aísla fallas por string y protege el controlador ante sobretensiones costeras.',
  },
  {
    step: '03',
    stageTitle: 'Regulación MPPT Interna',
    equipmentName: 'MPPT Interno 100 A / 150 Vcs (Bus 48 V)',
    electricalValues: 'Soporta 6 arreglos // × 3 paneles/string = 18 paneles máx. · 0 sobrantes · 0 ext.',
    protectionAndCable: 'Breaker DC 63 A entrada · SPD DC 150 V · Breaker DC 125 A salida · H1Z2Z2-K 10 mm²',
    feedsTarget: 'Opera a 136,2 Voc (< 150 Vcs) y 66,1 A NOCT (< 100 A), con 12 paneles libres para expansión.',
  },
  {
    step: '04',
    stageTitle: 'Almacenamiento 48 V (36 h)',
    equipmentName: '2 × Baterías Rack LiFePO4 48 V / 200 Ah en Paralelo (1S2P)',
    electricalValues: '48 V / 400 Ah · 19,20 kWh totales · 15,36 kWh útiles (80% DoD · 36 h respaldo)',
    protectionAndCable: 'Cable cobre estañado AWG 2/0 + puentes 1S2P · Breaker MCCB 125 A · Gabinete IP65',
    feedsTarget: 'Garantiza 36 horas de respaldo autónomo (>24 h) para sostener la nevera 24 h sin red eléctrica.',
  },
  {
    step: '05',
    stageTitle: 'Inversión DC → AC',
    equipmentName: '1 × Inversor Swing Energy SPI 5 kW (Req. 4,99 kW)',
    electricalValues: 'Salida 110/120 V AC / 60 Hz · 5.000 W cont. · 15.000 W pico arranque',
    protectionAndCable: 'Acometida AWG 8 THHN · Breaker Principal AC 50 A · SPD AC II · GFCI 30 mA',
    feedsTarget: 'Absorbe sin caídas los 3.495 W de pico inductivo (×4 · margen 4,29×) hacia el tablero AC.',
  },
  {
    step: '06',
    stageTitle: 'Distribución en 3 Circuitos',
    equipmentName: 'Tablero AC 110/120 V Separado en 3 Circuitos (Cto. 1 · Cto. 2 · Cto. 3)',
    electricalValues: 'Cto. 1: 875 W (C3+C4) · Cto. 2: 180 W 24h (C1) · Cto. 3: 400 W (C2)',
    protectionAndCable: 'Cto. 1 [C3 15A + C4 20A GFCI] · Cto. 2 [C1 20A C] · Cto. 3 [C2 20A C]',
    feedsTarget: 'Separa luminarias/tomas/cargadores (Cto. 1) de la nevera 24 h (Cto. 2) y bomba 1/2 HP (Cto. 3).',
  },
  {
    step: '07',
    stageTitle: 'Cargas Finales Alimentadas',
    equipmentName: 'Estación UDO / Revolution Seaweed + Muelle en L',
    electricalValues: 'Cto. 1: 5,52 kWh · Cto. 2: 4,32 kWh (Nevera 24 h) · Cto. 3: 0,40 kWh (10,24 kWh/día)',
    protectionAndCable: 'Canalización PVC Schedule 40 UV · Luminarias y tomas exteriores IP65',
    feedsTarget:
      'Cto. 1 (4 LEDs, 2 Ventiladores, Internet 40W, VHF, USB 120W, Reserva, Fantasma), Cto. 2 (Nevera 24h) y Cto. 3 (Bomba 1/2 HP).',
  },
];

export const PROJECT_PROBLEM_POINTS = [
  {
    code: '01',
    title: 'Granja de Kappaphycus alvarezii subaprovechada por falta de electricidad',
    detail:
      'En Cubagua opera una granja marina de Kappaphycus alvarezii (fuente de kappa-carragenina con ciclos de 45 días), pero sin electricidad continua ni refrigeración 24 h no existen condiciones óptimas para que más operarios permanezcan en la isla.',
  },
  {
    code: '02',
    title: 'Costo real de combustible en Margarita ($0,50/L), flete en lancha y riesgo ecológico',
    detail:
      'Isla de Cubagua carece de acometida submarina. Operar plantas a gasolina o diésel exige surtir a $0,50/L en Margarita, trasladar 6–9 bidones/mes en lancha y asumir alto mantenimiento por salitre (~$2.308–$2.468/año), con riesgo de derrames sobre las 5 parcelas.',
  },
  {
    code: '03',
    title: 'Salinidad extrema (< 25 m del mar) y protección ambiental ABRAE',
    detail:
      'El techo metálico actual presenta oxidación severa por salitre y la isla es zona protegida ABRAE donde están restringidos los vaciados de concreto invasivos. Se requiere cubierta renovada Galvalume, acero inoxidable AISI 316, gabinetes IP65 y 3 circuitos AC independientes.',
  },
];

export const PRESENTATION_CHAPTERS: Array<{
  id: 'contexto' | 'tecnica' | 'social' | 'ambiental' | 'economico' | 'argumentaciones';
  step: string;
  label: string;
  shortLabel: string;
  focus: string;
  accentHex: string;
}> = [
  {
    id: 'contexto',
    step: '01',
    label: 'Contexto y Problema',
    shortLabel: 'Contexto',
    focus: 'Granja Kappaphycus en Cubagua, refrigeración 24 h y solución en 3 circuitos',
    accentHex: '#0B7A88',
  },
  {
    id: 'tecnica',
    step: '02',
    label: 'Ingeniería Fotovoltaica',
    shortLabel: 'Ingeniería FV',
    focus: '6×529 W NOCT (3S2P), SPI 5 kW, 2×48 V/200 Ah (36 h), MPPT 100 A',
    accentHex: '#0284C7',
  },
  {
    id: 'social',
    step: '03',
    label: 'Impacto Social',
    shortLabel: 'Social',
    focus: 'Habitabilidad 24/7 (4→8 pers.), nevera 24 h, VHF y apoyo a pescadores',
    accentHex: '#0EA5E9',
  },
  {
    id: 'ambiental',
    step: '04',
    label: 'Impacto Ambiental',
    shortLabel: 'Ambiental',
    focus: '4,01–4,75 t CO₂/año evitadas, combustible, km, árboles y ABRAE',
    accentHex: '#10B981',
  },
  {
    id: 'economico',
    step: '05',
    label: 'Impacto Económico y ROI',
    shortLabel: 'Económico / ROI',
    focus: 'Swing Energy ($14.195), Margarita $0,50/L y cosecha Kappaphycus',
    accentHex: '#D97706',
  },
  {
    id: 'argumentaciones',
    step: '06',
    label: 'Sustentación y Defensa',
    shortLabel: 'Sustentación',
    focus: '5 tesis técnicas, Q&A jurado, riesgos marinos y escalabilidad',
    accentHex: '#6366F1',
  },
];

export const SOCIAL_IMPACT_DATA = {
  beforeState: [
    'Sin electricidad continua: estadías breves y rotación forzada que impiden aprovechar el potencial real de las 5 parcelas de algas.',
    'Sin refrigeración 24 h confiable para alimentos ni muestras biológicas; agua sin bombeo automático desde los 3 tanques.',
    'Oscuridad nocturna en casa y muelle en L; incomunicación ante emergencias marítimas y dependencia de bidones de combustible.',
    'Pescadores locales y trabajadores independientes sin punto limpio de recarga para teléfonos, linternas ni radios.',
  ],
  afterState: [
    'Habitabilidad óptima 24/7 con 36 horas de respaldo autónomo (>24 h) para 4 residentes fijos y hasta 8 personas en jornadas de cosecha.',
    'Refrigeración continua 24 h (Circuito 2 · 4,32 kWh/día) y bombeo de agua 1/2 HP (Circuito 3) aislados eléctricamente.',
    'Seguridad nocturna con 4 luminarias LED IP65 (10 W), 2 ventiladores, internet satelital 24 h y radio VHF marino conectado con Margarita.',
    'Estación comunitaria USB IP65 (120 W) en el muelle en L para pescadores, visitantes y equipo de Revolution Seaweed.',
  ],
  pillars: [
    {
      code: '01',
      title: 'Permanencia Continua en la Granja de Algas',
      metric: '4 → 8 personas · 36 h respaldo',
      description:
        'Resuelve el cuello de botella humano de Cubagua: al proveer nevera 24 h, ventilación, agua bombeada y luz con respaldo de 36 horas, permite que más técnicos y cultivadores permanezcan atendiendo las 5 parcelas.',
    },
    {
      code: '02',
      title: 'Salud, Cadena de Frío 24 h y Seguridad Nocturna',
      metric: 'Nevera 24 h + 4 LEDs IP65',
      description:
        'Asegura conservación inocua de víveres y muestras científicas las 24 horas en circuito dedicado (Cto. 2) e ilumina la estación y el muelle en L para embarque y desembarque seguro sin ruido ni humos tóxicos.',
    },
    {
      code: '03',
      title: 'Conectividad Insular y Emergencias Marítimas',
      metric: 'Internet 40 W (24 h) + Radio VHF',
      description:
        'Mantiene enlace satelital permanente (40 W × 24 h) y radio marino VHF (30 W × 12 h) con Margarita y capitanía de puerto, elevando la seguridad ocupacional de todo el personal en isla.',
    },
    {
      code: '04',
      title: 'Apoyo Comunitario e Impulso Académico',
      metric: 'Estación USB 120 W + Casa UDO',
      description:
        'Habilita carga limpia gratuita en el muelle para pescadores artesanales de la zona y transforma la estación en un espacio permanente para estudiantes, tesistas e investigadores en economía azul.',
    },
  ],
};

export const ENVIRONMENTAL_FACTORS = {
  // Precios reales en estaciones internacionales / comerciales de Isla de Margarita (Nueva Esparta)
  margaritaGasolineUsdPerLiter: 0.5, // $0,50 USD/L gasolina dolarizada internacional en Margarita
  margaritaDieselUsdPerLiter: 0.5, // $0,50 USD/L diésel tarifa internacional/privada sin subsidio de flota en Nueva Esparta
  boatFuelFreightUsdPerMonth: 45, // Logística marítima de bidones en lancha Margarita ↔ Cubagua
  gasolineGensetLitersPerKwh: 0.55, // Planta gasolina 5 kVA en carga parcial insular (0,50–0,60 L/kWh)
  dieselGensetLitersPerKwh: 0.4, // Planta diésel 5 kVA en carga parcial insular (0,38–0,42 L/kWh)
  gasolineMaintenanceUsdPerMonth: 75, // Aceite cada 50–100 h, bujías, filtros y corrosión salina
  dieselMaintenanceUsdPerMonth: 85, // Aceite, filtros gasoil/aire, inyectores en ambiente C5-M
  co2KgPerGasolineLiter: 2.31, // Factor oficial IPCC / EPA combustión gasolina (kg CO₂ / L)
  co2KgPerDieselLiter: 2.68, // Factor oficial IPCC / EPA combustión diésel (kg CO₂ / L)
  // Equivalencias cotidianas
  carCo2KgPerKm: 0.192, // Vehículo sedán promedio (~192 g CO₂/km, ref. EPA)
  treeCo2KgPerYear: 22, // Absorción promedio anual de un árbol adulto
  margaritaPerimeterKm: 150, // Perímetro vial aproximado Isla de Margarita
  caracasValenciaRoundTripKm: 360, // Ida y vuelta Caracas ↔ Valencia
  jerrycanLiters: 20, // Bidón típico trasladado en lancha
  carTankLiters: 50, // Tanque de carro sedán promedio
  earthCircumferenceKm: 40075,
  annualSolarMaintenanceUsd: 90, // Lavado con agua dulce + revisión anual bornes/grasa dieléctrica
};

export const KAPPAPHYCUS_FARM_DATA = {
  speciesScientific: 'Kappaphycus alvarezii',
  commercialProduct: 'Kappa-carragenina (industria alimentaria, farmacéutica, cosmética y bioestimulantes)',
  cycleDays: 45, // Ciclo óptimo de cosecha en Cubagua/Coche (45–49 días ≈ 8 ciclos/año)
  dailyGrowthRateRange: '6,0% – 8,9%/día', // TDC documentada en aguas de Coche y Cubagua (~39 ‰ salinidad)
  wetToDryRatio: 10, // 10 t biomasa fresca = 1 t seca comercial (~10% rendimiento seco)
  commercialYieldPerHaYearDryTons: 60, // Referencia comercial Coche/Cubagua (~5 t secas/ha·mes; potencial >100 t/ha·año)
  localFarmgateUsdPerDryTon: 200, // Precio pagado al productor local en Nueva Esparta ($200/t seca)
  internationalExportUsdPerDryTon: 600, // Precio internacional referencia materia prima seca ($600/t seca)
  exportNetMarginUsdPerDryTon: 300, // Margen neto comercial estimado al exportar directo (~50% de $600/t)
  defaultExtraDryTonsPerMonth: 1.0, // Incremento conservador (+1,0 t seca/mes = +10 t húmedas/mes) al habilitar permanencia 24/7
};

export const JURY_ARGUMENTS = [
  {
    code: '01',
    pillar: 'Rigor Fotovoltaico (NOCT y Simetría 3S2P)',
    thesis: 'Dimensionamiento real NOCT cerrado en 6 paneles simétricos 3S2P (113,4 Vmp / 136,2 Voc)',
    proof:
      'Aunque la demanda mínima arroja 5 módulos a 529 W NOCT, por simetría eléctrica en el MPPT de 150 V cerramos el arreglo en 6 paneles 3S2P (2 strings × 3 en serie = 136,2 Voc < 150 Vcs · 29,82 A Isc). A 5 HSP cosechamos 15,87 kWh/día frente a 10,24 kWh/día (155% de cobertura real).',
    impact: 'Elimina desbalances entre strings y deja +5,63 kWh/día para recargar el banco doble de 19,20 kWh en un solo día.',
  },
  {
    code: '02',
    pillar: 'Refrigeración 24 h y Respaldo de 36 Horas',
    thesis: 'Inversor de 5 kW (Req. 4,99 kW) + 2 Baterías LiFePO4 48 V / 200 Ah para 36 h de autonomía',
    proof:
      'Con nevera operando 24 h (4,32 kWh/día) en un sitio sin electricidad, el banco doble 1S2P (2 × 48 V / 200 Ah = 19,20 kWh nom. · 15,36 kWh útiles al 80% DoD) garantiza exactamente 36 horas continuas (>24 h) de respaldo. El SPI 5 kW soporta 15.000 W pico frente a 3.495 W calculados (4,29× holgura).',
    impact: 'Asegura que jamás se corte la cadena de frío ni las comunicaciones, con >12 años de vida útil LiFePO4.',
  },
  {
    code: '03',
    pillar: 'Selectividad e Ingeniería Marina',
    thesis: 'Tablero dividido en 3 circuitos independientes + blindaje anticorrosivo C5-M',
    proof:
      'Cto. 1 (4 LEDs, 2 ventiladores, internet 40 W, VHF, USB 120 W con GFCI), Cto. 2 (Nevera 24 h · 20 A curva C) y Cto. 3 (Bomba 1/2 HP · 20 A curva C). Todo en sala técnica cerrada IP65 con ventilación louver, AISI 316, cable H1Z2Z2-K y tierra COVENIN 200 < 5 Ω.',
    impact: 'Un cortocircuito en el muelle o mantenimiento de la bomba jamás apaga la nevera 24 h.',
  },
  {
    code: '04',
    pillar: 'Sostenibilidad ABRAE y Clima',
    thesis: 'Cero concreto en suelo protegido y 4,01–4,75 toneladas de CO₂ evitadas al año',
    proof:
      'Se renueva el techo oxidado de Casa UDO con Galvalume ligero (0 m³ concreto, 100% desmontable). Evita quemar 1.495 L de diésel (75 bidones) o 2.056 L de gasolina (103 bidones) al año, eliminando derrames sobre las parcelas de Kappaphycus alvarezii.',
    impact: 'Protege un ecosistema ABRAE y potencia el cultivo de algas regenerativas (carbono azul).',
  },
  {
    code: '05',
    pillar: 'Rentabilidad (ROI) y Escalabilidad',
    thesis: 'Inversión oficial Swing Energy ($14.195) recuperable en 2,4–3,0 años con 12 paneles libres',
    proof:
      'Con precios verificados del catálogo Swing Energy (6× 700 W en 3S2P a $420 y 2× Rack 48 V/200 Ah a $2.915), el sistema se paga en ~3,0 años sumando +1 t seca/mes de Kappaphycus ($200/t local) o en ~2,4 años exportando directo, además de ahorrar ~$2.468/año en gasolina Margarita ($0,50/L).',
    impact: 'Convierte un gasto perpetuo en combustible en un activo productivo con refrigeración 24 h real.',
  },
];

export const JURY_QA_ITEMS = [
  {
    question: '¿Por qué usar 6 paneles en arreglo 3S2P y 2 baterías de 48 V / 200 Ah?',
    answer:
      'En Cubagua no hay red eléctrica y la nevera opera 24 h (4,32 kWh/día), exigiendo 36 h de respaldo (2× 48 V / 200 Ah = 19,20 kWh nom. · 15,36 kWh útiles). Aunque la energía mínima calcula 5 paneles, 5 es impar y no permite strings equilibrados en el MPPT de 150 V; al cerrar en 6 paneles 3S2P (2 strings × 3 en serie = 136,2 Voc < 150 Vcs) garantizamos simetría eléctrica perfecta y 15,87 kWh/día (155%) para recargar el banco doble.',
    keyMetric: '6 × 529 W (3S2P) = 15,87 kWh/d · 2× 48V 200Ah = 36 h',
  },
  {
    question: '¿Qué ocurre si la granja de Kappaphycus crece y necesitan más paneles o personal?',
    answer:
      'El controlador MPPT interno 100 A / 150 V (catálogo Swing pág. 37) admite hasta 6 arreglos en paralelo por 3 paneles en serie = 18 paneles máximos (0 controladores externos). Hoy instalamos 6 en 3S2P (33% de su capacidad, 0 sobrantes), dejando espacio libre para sumar hasta 12 paneles más (4 strings extra de 3S).',
    keyMetric: '18 paneles máx. en MPPT · 0 MPPT ext. · 12 libres',
  },
  {
    question: '¿Por qué 2 baterías Rack LiFePO4 48 V / 200 Ah ($2.915 c/u) y no plomo-ácido?',
    answer:
      'En temperaturas costeras elevadas las baterías plomo-ácido duran 1,5–2,5 años (50% DoD útil), emiten gases corrosivos y requerirían 4–5 reemplazos en 10 años dejando plomo tóxico en zona ABRAE. Las 2 Rack LiFePO4 48 V / 200 Ah Swing Energy en paralelo entregan 19,20 kWh (15,36 kWh útiles = 36 h exactas) y >6.000 ciclos (~12–15 años).',
    keyMetric: 'Pág. 25 Catálogo Swing · 19,20 kWh · >6.000 ciclos · 36 h',
  },
  {
    question: '¿Qué sucede si hay un día muy nublado o si todos los equipos arrancan al mismo tiempo?',
    answer:
      'En arranques simultáneos (nevera 720 W + bomba 1/2 HP 1.600 W + 2 ventiladores 400 W + resto = 3.495 W pico ×4), el inversor SPI 5 kW (req. 4,99 kW) tolera hasta 15.000 W pico en 20 ms (margen 4,29×). En nubosidad prolongada, el banco doble ofrece 36 h de autonomía completa y el tablero de 3 circuitos permite aislar Cto. 1 o Cto. 3 preservando 100% la nevera 24 h (Cto. 2).',
    keyMetric: '4,29× holgura de pico · 36 h de respaldo · 3 circuitos',
  },
  {
    question: '¿Cómo garantizan que el salitre de Cubagua (< 25 m del mar) no destruya la instalación?',
    answer:
      'El proyecto incluye cuatro barreras marinas reales: (1) renovación del techo oxidado por Galvalume C5-M, (2) rieles AL6005-T5 con tornillería 100% acero inoxidable AISI 316, (3) sala técnica cerrada con puerta y rejillas louver + gabinetes herméticos IP65 / NEMA 4X, y (4) cable solar Swing 6 mm² (pág. 40) con puesta a tierra Copperweld < 5 Ω.',
    keyMetric: 'AISI 316 + IP65 + Cable Solar 6 mm² + Galvalume C5-M',
  },
  {
    question: '¿Cómo se justifica el ROI de $14.195 USD si la gasolina en Margarita cuesta $0,50/L?',
    answer:
      'En Margarita la gasolina internacional cuesta $0,50/L, pero en Cubagua se suma el flete marítimo de 103 bidones/año (~$540/año) y mantenimiento severo por salitre (~$900/año), sumando ~$2.468/año solo en planta. Al habilitar refrigeración 24 h y permanencia continua para cosechar +1 t seca/mes extra de Kappaphycus ($200/t local o $600/t exportación), el retorno baja a solo 2,4–3,0 años.',
    keyMetric: 'Payback 3,0 años (local) · 2,4 años (exportación)',
  },
];

export const PROJECT_OBJECTIVES = {
  general:
    'Diseñar e implementar una micro-red fotovoltaica Off-Grid de 48 V DC / 110–120 V AC con arreglo simétrico 3S2P (6 paneles) y 36 horas de respaldo autónomo (>24 h) separada en 3 circuitos independientes, montada sobre un techo renovado Galvalume con sala técnica cerrada, para garantizar refrigeración 24 h y operación sostenible en la Estación UDO / Revolution Seaweed de Isla de Cubagua.',
  specific: [
    {
      code: '01',
      title: 'Renovación de cubierta y captación 3S2P (6 × 700 W STC) sin concreto',
      description:
        'Sustituir las láminas oxidadas de Casa UDO por cubierta termo-reflectiva Galvalume con 6 paneles de 700 W STC en 3S2P (529 W NOCT · 4,20 kWp · 15,87 kWh/día) fijados con tornillería AISI 316.',
    },
    {
      code: '02',
      title: 'Separación física del tablero AC en 3 circuitos independientes',
      description:
        'Aislar Circuito 1 (4 LEDs, 2 ventiladores, internet 40 W, VHF, USB 120 W), Circuito 2 (nevera continua 24 h · 4,32 kWh/día) y Circuito 3 (bomba hídrica 1/2 HP) para cero cortes.',
    },
    {
      code: '03',
      title: 'Sala técnica cerrada con banco doble 48 V / 400 Ah (36 h respaldo)',
      description:
        'Resguardar el inversor de 5 kW (100 A / 150 V), protecciones DC/AC y 2 baterías Rack LiFePO4 48 V / 200 Ah en paralelo (19,20 kWh nom. · 15,36 kWh útiles = 36 h respaldo) en recinto cerrado IP65.',
    },
    {
      code: '04',
      title: 'Validación técnica, simulación 24h y presupuesto oficial Swing Energy',
      description:
        'Modelar el cuadro de carga de 10,24 kWh/día, la curva solar de 5 HSP en Cubagua, la verificación del MPPT (18 paneles máx. · 0 sobrantes · 0 ext.) y el presupuesto oficial de $14.195 USD.',
    },
  ],
};

export const PROJECT_TESTIMONIALS = [
  {
    quote:
      'Separar la nevera de operación 24 horas y la bomba de trasvase en circuitos independientes con 36 horas de respaldo real nos da tranquilidad total para permanecer en isla sin red eléctrica.',
    author: 'Prof. Miguelis Gil',
    role: 'Facilitación y Tutoría Académica del Proyecto',
    metric: 'Nevera 24 h (Cto. 2) + 36 h respaldo autónomo (2× 48 V / 200 Ah)',
  },
  {
    quote:
      'Eliminar la planta a combustión y contar con refrigeración continua, luz LED y estación USB en el muelle en L permite mayor permanencia en el cultivo de Kappaphycus alvarezii sin riesgo de derrames.',
    author: 'Equipo Revolution Seaweed',
    role: 'Operación Acuícola · Granja de Kappaphycus Cubagua',
    metric: '0 derrames de combustible · ~$2.468 USD/año ahorrados vs. gasolina',
  },
  {
    quote:
      'Cerrar la sala técnica con puerta metálica y rejillas louver protege la inversión del inversor de 5 kW y el banco doble 2× 48 V / 200 Ah frente al salitre directo sin perder disipación térmica.',
    author: 'Prof. Luis, Ricardo Mujica, Ulises Linares y Juan Rivas',
    role: 'Asesoría Técnica de Ingeniería',
    metric: '5 HSP Cubagua · 6 paneles 3S2P · 36 h respaldo (19,20 kWh · 0 sobrantes)',
  },
];



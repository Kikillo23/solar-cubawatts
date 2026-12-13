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
  backupHoursTarget: 10, // Horas de respaldo requeridas para el banco 48 V
  requiredInverterKw: 4.99, // Potencia total requerida de inversores según hoja de cálculo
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
  backupHours: 10,
  panelPowerStcW: 700,
  panelPowerNoctW: 529,
  panelVmpNoctV: 37.8,
  panelImpNoctA: 14,
  panelVocNoctV: 45.4,
  panelIscNoctA: 14.91,
  panelCount: 4,
  batteryVoltageV: 48,
  batteryCapacityAh: 200,
  batteryCount: 1,
  mpptParallelArraysSupported: 6, // floor(100 / 14.91) = 6
  mpptSeriesStringsCount: 3, // floor(150 / 45.4) = 3
  mpptTotalPanelsSupported: 18, // 6 * 3 = 18
  mpptSurplusPanelsOutside: 0, // max(0, 4 - 18) = 0
};

export const CIRCUITS_META: Record<CircuitId, CircuitMeta> = {
  C1: {
    id: 'C1',
    code: 'Rama C1',
    name: 'Neveras y Cadena de Frío',
    shortName: 'Neveras',
    breakerAmps: 20,
    wireGaugeAwg: 'AWG 12 THHN',
    colorHex: '#06B6D4',
    description:
      'Rama exclusiva para refrigeración con factor de arranque ×4: nevera de conservación (180 W nom. / 720 W pico).',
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
      'Rama dedicada de fuerza para trasvase hídrico desde los 3 tanques norte (400 W nom. / 1.600 W pico ×4).',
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
      '8 luminarias LED IP65 distribuidas entre casa UDO, patio y muelle en L (120 W nom. · 1.200 Wh/día).',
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
      '4 ventiladores (200 W / 800 W pico), internet 24h, radio VHF, estación USB 10 puertos para pescadores/visitantes, reserva y vacío.',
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
      'Agrupa iluminación LED (C3) y tomas/ventilación/cargadores USB con diferencial GFCI (C4), totalmente aislado de las neveras y la bomba de agua.',
    protectionSpec:
      'Breakers independientes C3 (15 A · AWG 14) + C4 (20 A + GFCI marino · AWG 12)',
    deploymentScope:
      '8 LEDs (120 W) + 4 ventiladores (200 W) + Internet/VHF (90 W) + USB 10p (150 W) + Reserva (500 W) + vacío = 1.060 W · 7.980 Wh/día',
    colorHex: '#F59E0B',
    phaseBudgetUsd: 350,
  },
  F2: {
    id: 'F2',
    code: 'Circuito 2',
    title: 'Circuito 2 · Neveras (Cadena de Frío Autónoma)',
    shortTitle: 'Neveras',
    circuits: ['C1'],
    isolationRule:
      'Circuito exclusivo para conservación de víveres y muestras biológicas: ninguna falla o sobrecarga en tomas, cargadores o bomba interrumpe el frío.',
    protectionSpec: 'Breaker curva C 20 A · Cable AWG 12 THHN · Supresor transientes',
    deploymentScope:
      'Nevera de conservación 180 W nom. (720 W pico ×4 · 10 h/día) = 1.800 Wh/día',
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
      'Alimentación separada para la bomba de agua de 1/2 HP (pico ×4 de 1.600 W), permitiendo trasvase desde los tanques sin afectar neveras ni luminarias.',
    protectionSpec:
      'Breaker curva C 20 A · Cable AWG 10 THHN · Protector de arranque inductivo',
    deploymentScope:
      'Bomba de agua 1/2 HP 400 W nom. (1.600 W pico ×4 · 1 h/día) = 400 Wh/día',
    colorHex: '#2563EB',
    phaseBudgetUsd: 165,
  },
};

export const BASELINE_LOADS: LoadItem[] = [
  {
    id: 'nevera-conservacion',
    circuitId: 'C1',
    name: 'Nevera de conservación',
    quantity: 1,
    unitPowerW: 180,
    surgeFactor: 4,
    hoursPerDay: 10,
    enabled: true,
    notes: 'Circuito 2 · Compresor inductivo ×4 arranque (720 W pico). Conservación de víveres y muestras.',
  },
  {
    id: 'bomba-medio-hp',
    circuitId: 'C2',
    name: 'Bomba de agua 1/2 HP',
    quantity: 1,
    unitPowerW: 400,
    surgeFactor: 4,
    hoursPerDay: 1,
    enabled: true,
    notes: 'Circuito 3 · Motor inductivo ×4 arranque (1.600 W pico). Trasvase desde los 3 tanques norte.',
  },
  {
    id: 'ventiladores',
    circuitId: 'C4',
    name: 'Ventiladores de estación',
    quantity: 4,
    unitPowerW: 50,
    surgeFactor: 4,
    hoursPerDay: 10,
    enabled: true,
    notes: 'Circuito 1 (Tomas/Vent.) · 4 unidades × 50 W = 200 W nom. | 800 W pico ×4 | 2.000 Wh/día.',
  },
  {
    id: 'led-casa-patio-muelle',
    circuitId: 'C3',
    name: 'Luminarias LED casa / patio / muelle',
    quantity: 8,
    unitPowerW: 15,
    surgeFactor: 1,
    hoursPerDay: 10,
    enabled: true,
    notes: '8 puntos × 15 W = 120 W. Seguridad nocturna para estación y desembarco en muelle.',
  },
  {
    id: 'internet-enlace',
    circuitId: 'C4',
    name: 'Internet satelital / enlace',
    quantity: 1,
    unitPowerW: 60,
    surgeFactor: 1,
    hoursPerDay: 24,
    enabled: true,
    notes: 'Operación continua 24 h para monitoreo y coordinación logística desde Cubagua.',
  },
  {
    id: 'radio-vhf',
    circuitId: 'C4',
    name: 'Radio de comunicaciones VHF',
    quantity: 1,
    unitPowerW: 30,
    surgeFactor: 1,
    hoursPerDay: 12,
    enabled: true,
    notes: 'Enlace con embarcaciones, pescadores y capitanía de puerto.',
  },
  {
    id: 'estacion-usb-10',
    circuitId: 'C4',
    name: 'Estación USB 10 puertos (apoyo comunitario)',
    quantity: 1,
    unitPowerW: 150,
    surgeFactor: 1,
    hoursPerDay: 6,
    enabled: true,
    notes: 'Carga simultánea para pescadores, trabajadores independientes de algas y visitantes.',
  },
  {
    id: 'reserva-operativa',
    circuitId: 'C4',
    name: 'Reserva operativa y herramientas',
    quantity: 1,
    unitPowerW: 500,
    surgeFactor: 1,
    hoursPerDay: 2,
    enabled: true,
    notes: 'Margen para equipos de campo, secado o carga adicional en días de abastecimiento (8 pers.).',
  },
  {
    id: 'consumo-fantasma',
    circuitId: 'C4',
    name: 'Consumo fantasma (inversor en vacío + cargadores)',
    quantity: 1,
    unitPowerW: 45,
    surgeFactor: 1,
    hoursPerDay: 24,
    enabled: true,
    isPhantom: true,
    notes: 'Autoconsumo de reposo del inversor SPI 5 kW y fuentes standby = 1.080 Wh/día.',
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
  panelCount: 4,
  seriesCount: 2,
  parallelStrings: 2,
  selectedPanelId: 'swing-700w',
  inverterModel: 'Swing Energy SPI 5 kW Off-Grid (48 V · MPPT Interno 100 A / 150 V)',
  inverterNominalW: 5000,
  inverterSurgeW: 15000,
  inverterVoltageAc: 120,
  inverterUnitPriceUsd: 1565, // Catálogo Swing Energy pág. 29
  batteryModel: 'Batería de Litio Rack LiFePO4 48 V / 200 Ah (9,60 kWh · 200 A BMS)',
  batteryCount: 1,
  batteryUnitVoltageV: 48,
  batteryUnitAh: 200,
  batteryDodLimit: 0.8,
  batteryUnitPriceUsd: 2915, // Precio oficial Catálogo Swing Energy pág. 25 ($2.915)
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
    segment: 'Arreglo PV 2S2P (4× 700W STC / 529W NOCT) → Combinadora IP65',
    voltage: '75,6 Vmp / 90,8 Voc DC (NOCT)',
    current: '28,0 A Imp / 29,82 A Isc',
    conductor: 'H1Z2Z2-K 6 mm² (rojo/negro)',
    protection: 'Fusibles gPV 20 A por string + Seccionador DC 1000V 40A + SPD DC Tipo II (1000 V)',
    standard: 'EN 50618 / IEC 62930',
  },
  {
    segment: 'Combinadora IP65 → MPPT Interno 100 A / 150 V',
    voltage: '75,6 Vmp DC (< 150 Vcs máx.)',
    current: '28,0 A entrada → 44,1 A NOCT / 55,1 A diseño (×1,25)',
    conductor: 'H1Z2Z2-K 10 mm² / AWG 8',
    protection: 'Breaker DC bipolar 63 A + SPD DC Tipo II (150 V) / Breaker DC 125 A salida a barra',
    standard: 'COVENIN 200 / NEC 690',
  },
  {
    segment: 'Banco 1× LiFePO4 48 V / 200 Ah ↔ Inversor SPI 5 kW',
    voltage: '48 V DC nominal (9,60 kWh)',
    current: '104 A nominal / 200 A BMS máx.',
    conductor: 'Cable flexible cobre estañado AWG 2/0',
    protection: 'Breaker DC moldeado (MCCB) 125 A – 150 A + Barra colectora cobre',
    standard: 'COVENIN 200 / UL 1741',
  },
  {
    segment: 'Inversor SPI 5 kW → Tablero AC 120 V (3 Circuitos · 4 Ramas)',
    voltage: '120 V AC / 60 Hz monofásico',
    current: '13,7 A nominal / 33,2 A pico arranque',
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
    title: 'Inversor 5 kW (4,99 kW req.), 10 h de respaldo y demanda de 10,18 kWh/día',
    advisorFocus: 'Revisión técnica (Prof. Luis, Ricardo Mujica, Ulises Linares y Juan Rivas) + Prof. Miguelis Gil',
    engineeringCriterion:
      'Validar la selección de 1 inversor de 5 kW (48 V · MPPT 100 A / 150 V) frente a los 4,99 kW requeridos, soportando 3.980 W de pico inductivo (×4) y 10 horas de respaldo con batería LiFePO4 48 V / 200 Ah (9,60 kWh nom. / 7,68 kWh útiles).',
    currentMetrics: '4,99 kW req. → 5 kW elegido · 10 h respaldo · 1× 48 V / 200 Ah (9,60 kWh)',
    status: 'en_revision',
    reviewerNote:
      'Holgura de arranque 3,77× sobre pico calculado y cobertura solar del 104% con 5 HSP.',
  },
  {
    id: 'val-2',
    indexLabel: '02',
    title: 'Arreglo 4 × 700 W STC (529 W NOCT) y capacidad del MPPT Interno (18 paneles máx.)',
    advisorFocus: 'Validación eléctrica de ingeniería — Diagrama unifilar y protecciones',
    engineeringCriterion:
      'Verificar que el controlador MPPT interno (100 A / 150 Vcs) soporta hasta 3 paneles en serie (150 / 45,4 Voc = 3) × 6 arreglos en paralelo (100 / 14,91 Isc = 6) = 18 paneles máximos. Con 4 paneles instalados (2S2P: 90,8 Voc, 29,82 A Isc), resultan 0 paneles sobrantes fuera del controlador.',
    currentMetrics: '4 × 700 W STC (529 W NOCT) · 6 arreglos × 3 strings = 18 máx. · 0 sobrantes',
    status: 'en_revision',
    reviewerNote:
      'Vmp 75,6 V / Voc 90,8 V dentro de 150 Vcs; Isc 29,82 A muy por debajo de 100 A máx.',
  },
  {
    id: 'val-3',
    indexLabel: '03',
    title: 'Renovación de techo Galvalume ABRAE y maqueta digital satelital',
    advisorFocus: 'Normativa ambiental ABRAE y rehabilitación de cubierta UDO',
    engineeringCriterion:
      'Sustentar ante la coordinación ambiental (ABRAE) y dirección UDO la sustitución de las láminas de zinc oxidadas por una cubierta ligera Galvalume/Aluzinc con anclajes de aluminio y acero inoxidable AISI 316 sin vaciados de concreto, integrando los 4 paneles de 700 W STC sobre la casa UDO.',
    currentMetrics: '0 m³ concreto vaciado · Techo Galvalume renovado · Acero Inox 316 + IP65',
    status: 'en_revision',
    reviewerNote:
      'Cubierta renovada reduce peso muerto y sella filtraciones; fijación coplanar sin perforar suelo.',
  },
  {
    id: 'val-4',
    indexLabel: '04',
    title: 'Arquitectura por 3 Circuitos Separados (Cto. 1 Lum/Tomas · Cto. 2 Neveras · Cto. 3 Bomba)',
    advisorFocus: 'Selectividad operativa y aislamiento de fallas por circuito',
    engineeringCriterion:
      'Confirmar la separación física e independencia total en 3 Circuitos: Circuito 1 Luminarias, Tomas y Cargadores (C3 15A + C4 20A GFCI), Circuito 2 Neveras (C1 20A curva C) y Circuito 3 Bomba de Agua 1/2 HP (C2 20A curva C), evitando que picos de bomba o fallas en cargadores afecten la cadena de frío.',
    currentMetrics: 'Cto. 1: 1.060 W (Lum/Tomas) · Cto. 2: 180 W (Neveras) · Cto. 3: 400 W (Bomba)',
    status: 'en_revision',
    reviewerNote:
      'Permite aislar tomas/cargadores o la bomba 1/2 HP en mantenimiento sin apagar neveras.',
  },
];

export const SCALABILITY_SCENARIOS: ScalabilityScenario[] = [
  {
    id: 'udo-base',
    title: 'Base: Casa UDO / Revolution Seaweed',
    subtitle: 'Estación científica, cultivo marino y punto de apoyo costero',
    residentsRange: '4 residentes fijos · 8 día abastecimiento · 7 perros',
    dailyEnergyKwh: 10.18,
    nominalLoadW: 1640,
    peakLoadW: 3980,
    recommendedPanels620W: 4,
    arrayTopology: '2S2P (2,80 kWp STC · 2,12 kW NOCT)',
    inverterConfig: '1× 5 kW 48 V (Req. 4,99 kW)',
    batteryBank48VCount: 1,
    mpptConfig: '1× MPPT Interno 100 A / 150 V (4 de 18 paneles)',
    pergolaFootprintM2: 12.5,
    abraeNotes: 'Techo renovado Galvalume con fijación sin concreto; 100% desmontable bajo lineamientos ABRAE.',
    keyLoads: [
      'Circuito 2: Nevera conservación 180 W · Circuito 3: Bomba 1/2 HP 400 W',
      'Circuito 1: 8 LED casa/patio/muelle + 4 ventiladores',
      'Circuito 1: Internet 24h + Radio VHF + Estación USB 10 puertos',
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
      'Muelle en L, 5 parcelas marinas con boya roja, Casa UDO con techo Galvalume y 4 paneles 700 W STC (529 W NOCT), 3 tanques norte y anillo sur.',
  },
  {
    src: '/src/assets/images/udo_roof_solar_render_1796919345213.jpg',
    tag: 'Cubierta Renovada 2S2P',
    title: 'Techo Galvalume + 4 × 700 W STC (529 W NOCT) en Casa UDO',
    caption:
      'Sustitución de zinc oxidado por Aluzinc costero con rieles anodizados, tornillería AISI 316, lancha ARSH y combinadora IP65.',
  },
  {
    src: '/src/assets/images/swing_catalog_techwall_1796581563675.jpg',
    tag: 'Núcleo Swing 2026',
    title: 'Interior Sala Técnica: SPI 5 kW + MPPT 100A/150V + 48V 200Ah',
    caption:
      'Inversor SPI 5 kW (4,99 kW req.), MPPT interno 100 A / 150 V, tablero NEMA 4X y batería LiFePO4 48 V / 200 Ah (9,60 kWh · 10 h respaldo).',
  },
  {
    src: '/src/assets/images/breaker_3phase_render_1796919347765.jpg',
    tag: 'Tablero 3 Circuitos',
    title: 'Tablero AC 120 V · Cto. 1 Lum/Tomas · Cto. 2 Neveras · Cto. 3 Bomba',
    caption:
      'Separación física en 3 circuitos con protecciones DIN independientes, diferencial GFCI marino, DPS y barra de tierra COVENIN 200.',
  },
  {
    src: '/src/assets/images/cold_pump_room_render_1796919346045.jpg',
    tag: 'Circuito 2 + Circuito 3',
    title: 'Cuarto 1 · Nevera de Conservación y Bomba 1/2 HP',
    caption:
      'Nevera autónoma en Circuito 2 (180 W / 720 W pico) y bomba de trasvase 1/2 HP en Circuito 3 (400 W / 1.600 W pico) conectada a los 3 tanques.',
  },
  {
    src: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
    tag: 'Circuito 1 · Interior',
    title: 'Cuartos 2 y 3 · Dormitorios, Ventilación y Comms VHF',
    caption:
      'Iluminación LED cálida (C3) + 4 ventiladores, enlace satelital 24 h y radio VHF marino protegidos con GFCI en Circuito 1 (C4).',
  },
  {
    src: '/src/assets/images/pier_usb_seaweed_render_1796919345573.jpg',
    tag: 'Circuito 1 · Muelle y Algas',
    title: 'Muelle en L, 3 Balizas LED y Estación USB 10 Puertos',
    caption:
      'Apoyo limpio para pescadores y cultivadores de Revolution Seaweed frente a las 5 parcelas marinas sin planta diésel.',
  },
];

export const SCENE_HOTSPOTS: Record<string, SceneHotspotInfo> = {
  pergola: {
    id: 'pergola',
    title: 'Techo Renovado Galvalume + Arreglo Solar 2S2P',
    subtitle: '4 × Swing Energy 700 W STC (529 W NOCT) + Materiales Galvalume + Rieles/Inox + Mano de Obra',
    cameraPreset: 'pergola',
    phaseLabel: 'Núcleo Solar · Cubierta Renovada',
    budgetUsd: 3410,
    budgetBreakdown: [
      { item: '4 × Paneles 700 W STC / 529 W NOCT ($420 c/u)', priceUsd: 1680 },
      { item: 'Materiales Techo (12 láminas Galvalume cal. 24 + correas + sellador)', priceUsd: 920 },
      { item: 'Rieles aluminio AL6005-T5 + Clamps + Tornillería Inox AISI 316', priceUsd: 290 },
      { item: 'Mano de obra especializada techo, retiro zinc y montaje 2S2P', priceUsd: 520 },
    ],
    previewImageUrl: '/src/assets/images/udo_roof_solar_render_1796919345213.jpg',
    specs: [
      { label: 'Módulos FV', value: '4 × 700 W STC (529 W NOCT · 2,80 kWp)' },
      { label: 'Parámetros NOCT', value: 'Vmp 37,8 V · Imp 14 A · Voc 45,4 V · Isc 14,91 A' },
      { label: 'Fijación', value: 'Rieles AL6005-T5 + Acero Inox AISI 316' },
      { label: 'Capacidad MPPT', value: '4 de 18 paneles máx. (0 sobrantes)' },
    ],
    abraeNote:
      'Reemplaza las láminas de zinc oxidadas por una cubierta sellada ligera Galvalume con mano de obra certificada y cero vaciado de concreto en suelo ABRAE.',
  },
  cabinet: {
    id: 'cabinet',
    title: 'Sala Técnica Cerrada IP65 (Puerta + Ventilación)',
    subtitle: '1 × SPI 5 kW ($1.565) + 1 × Rack LiFePO4 48V 200Ah ($2.915) + MPPT 100A ($380) + Cables/Breakers',
    cameraPreset: 'cabinet',
    phaseLabel: 'Núcleo Solar · Recinto Cerrado IP65',
    budgetUsd: 6225,
    budgetBreakdown: [
      { item: '1 × Batería Rack LiFePO4 48 V / 200 Ah (Catálogo Swing pág. 25)', priceUsd: 2915 },
      { item: '1 × Inversor Híbrido Swing SPI 5 kW (Catálogo Swing pág. 29)', priceUsd: 1565 },
      { item: '1 × Controlador Solar MPPT 100 A / 150 V (Catálogo Swing pág. 37)', priceUsd: 380 },
      { item: 'Cables completos (Solar 6 mm² Swing $330 + THHN + AWG 2/0 + PE)', priceUsd: 620 },
      { item: 'Breakers DC/AC + Combinadora IP65 + Gabinete DC + Tablero 3 Circuitos NEMA 4X', priceUsd: 580 },
      { item: 'Puesta a Tierra Física COVENIN 200 (2× Copperweld + Barra Cu)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/tech_room_enclosed_door_1796921019420.jpg',
    specs: [
      { label: 'Inversor elegido', value: '1 × 5 kW · 48 V (Req. 4,99 kW)' },
      { label: 'MPPT interno', value: '100 A / 150 Vcs (6 arreglos × 3 strings = 18)' },
      { label: 'Banco batería', value: '1 × 48 V / 200 Ah (9,60 kWh · 10 h respaldo)' },
      { label: 'Tierra física', value: 'Barra Cu equipotencial + Copperweld < 5 Ω' },
    ],
    abraeNote:
      'Recinto cerrado con puerta de seguridad, ventilación cruzada y barra equipotencial de cobre conectada a pozo Copperweld bajo norma COVENIN 200.',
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
      { label: 'Protección PV Techo', value: '2× gPV 20 A + Secc. 1000V 40A + DPS II' },
      { label: 'Breakers DC 48 V', value: 'PV IN 63A · MPPT 125A · MCCB Bat. 125A' },
      { label: 'Breakers AC 120 V', value: 'Main 50A + GFCI 30mA + C1–C4 independientes' },
      { label: 'Cables y Tierra', value: 'H1Z2Z2-K + AWG 2/0 + THHN + Copperweld < 5 Ω' },
    ],
    abraeNote:
      'Aterramiento equipotencial de estructura Galvalume, marco de paneles, DPS PV/AC, chasis SPI/MPPT, rack de baterías y neutro/tierra en pozos de inspección COVENIN 200.',
  },
  breakerPanel: {
    id: 'breakerPanel',
    title: 'Tablero AC 120 V · 3 Circuitos Separados',
    subtitle: 'Main 50A + GFCI 30mA + DPS AC + Cto. 1 Lum/Tomas · Cto. 2 Neveras · Cto. 3 Bomba 1/2 HP',
    cameraPreset: 'breakerPanel',
    phaseLabel: 'Circuitos 1, 2 y 3 (4 Ramas)',
    budgetUsd: 675,
    budgetBreakdown: [
      { item: 'Circuito 1 · Luminarias, Tomas y Cargadores (C3 15A + C4 20A GFCI)', priceUsd: 350 },
      { item: 'Circuito 2 · Neveras (C1: Breaker 20 A curva C)', priceUsd: 160 },
      { item: 'Circuito 3 · Bomba de Agua 1/2 HP (C2: Breaker 20 A curva C)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/breaker_3phase_render_1796919347765.jpg',
    specs: [
      { label: 'Main + Seguridad', value: 'Main 50 A + GFCI 30 mA + DPS AC Tipo II' },
      { label: 'Circuito 1 · Lum/Tomas/USB', value: 'C3 (15 A) + C4 (20 A GFCI)' },
      { label: 'Circuito 2 · Neveras', value: 'C1 (180 W · 720 W pico · 20 A C)' },
      { label: 'Circuito 3 · Bomba 1/2 HP', value: 'C2 (400 W · 1.600 W pico · 20 A C)' },
    ],
    abraeNote:
      'Tablero NEMA 4X con palancas DIN físicas por circuito, barra de tierra de cobre conectada a la red equipotencial y aislamiento total entre ramas.',
  },
  roomCold: {
    id: 'roomCold',
    title: 'Cuarto 1 · Neveras (Cto. 2) y Bomba Hídrica (Cto. 3)',
    subtitle: 'Cadena de frío para víveres/muestras + Bomba 1/2 HP desde 3 tanques norte',
    cameraPreset: 'roomCold',
    phaseLabel: 'Circuito 2 (C1 Neveras) + Circuito 3 (C2 Bomba)',
    budgetUsd: 325,
    budgetBreakdown: [
      { item: 'Rama AC Circuito 2 Neveras (Breaker Curva C 20 A + AWG 12 THHN)', priceUsd: 160 },
      { item: 'Rama AC Circuito 3 Bomba 1/2 HP (Breaker Curva C 20 A + AWG 10 THHN)', priceUsd: 165 },
    ],
    previewImageUrl: '/src/assets/images/cold_pump_room_render_1796919346045.jpg',
    specs: [
      { label: 'Circuito 2 · Nevera', value: '180 W nom. / 720 W pico (10 h)' },
      { label: 'Circuito 3 · Bomba 1/2 HP', value: '400 W nom. / 1.600 W pico (1 h)' },
      { label: 'Consumo Cto. 2 + Cto. 3', value: '1.800 Wh (Cto. 2) + 400 Wh (Cto. 3) / día' },
      { label: 'Aislamiento', value: 'Breakers independientes Cto. 2 y Cto. 3' },
    ],
    abraeNote:
      'La bomba 1/2 HP en Circuito 3 trasvasa agua desde los 3 tanques norte sin compartir línea ni breaker con la nevera (Circuito 2).',
  },
  roomDorms: {
    id: 'roomDorms',
    title: 'Cuarto 2 · Dormitorios, Luminarias y Ventilación',
    subtitle: 'Descanso para 4 residentes fijos (8 día de abastecimiento) y patio',
    cameraPreset: 'roomDorms',
    phaseLabel: 'Circuito 1 · Luminarias (C3) y Tomas/Ventilación (C4)',
    budgetUsd: 195,
    budgetBreakdown: [
      { item: 'Rama Circuito 1 Iluminación LED interior/patio (C3)', priceUsd: 90 },
      { item: 'Rama Circuito 1 Ventilación y tomas dormitorios (C4 GFCI)', priceUsd: 105 },
    ],
    previewImageUrl: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
    specs: [
      { label: 'Ventiladores estación', value: '4 × 50 W = 200 W (800 W pico ×4)' },
      { label: 'Iluminación LED C3', value: '5 puntos casa/patio + 3 muelle' },
      { label: 'Consumo ventilación', value: '2.000 Wh/día (10 h/día)' },
      { label: 'Confort térmico', value: 'Techo Galvalume reflectivo + ventilación' },
    ],
    abraeNote:
      'Iluminación y ventiladores/tomas operan dentro del Circuito 1 con protecciones separadas C3 (15 A) y C4 (20 A GFCI).',
  },
  roomComms: {
    id: 'roomComms',
    title: 'Cuarto 3 · Sala de Monitoreo, VHF y Tomas',
    subtitle: 'Enlace satelital 24 h, Radio VHF marino y tomas de laboratorio UDO',
    cameraPreset: 'roomComms',
    phaseLabel: 'Circuito 1 · Tomas y Cargadores (C4 GFCI)',
    budgetUsd: 155,
    budgetBreakdown: [
      { item: 'Sub-tablero GFCI Circuito 1 + Tomas marinas + Canalización', priceUsd: 155 },
    ],
    previewImageUrl: '/src/assets/images/dorms_comms_render_1796919347885.jpg',
    specs: [
      { label: 'Internet satelital', value: '60 W × 24 h = 1.440 Wh/día' },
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
    subtitle: 'Techo renovado + 3 tanques norte + anillo sur + Lancha ARSH 106-23',
    cameraPreset: 'overview',
    phaseLabel: 'Sistema Completo 3 Circuitos · Llave en Mano',
    budgetUsd: 10440,
    budgetBreakdown: [
      { item: 'Núcleo Swing Energy (4×700W + MPPT 100A + Rack 48V 200Ah + SPI 5kW)', priceUsd: 6540 },
      { item: 'Techo Galvalume + Rieles/Inox + Mano de obra cubierta y montaje', priceUsd: 1730 },
      { item: 'Cables H1Z2Z2-K/THHN + Breakers DC/AC IP65 + Tierra COVENIN 200', priceUsd: 1365 },
      { item: 'LEDs IP65 + Estación USB 10p + Flete Marítimo y Comisionamiento', priceUsd: 805 },
    ],
    previewImageUrl: '/src/assets/images/cubagua_aerial_render_1796919344734.jpg',
    specs: [
      { label: 'Techo y mano de obra', value: 'Galvalume + rieles AL6005-T5 + instalación' },
      { label: 'Cables y Breakers', value: 'Solar 6 mm² · AWG 2/0 · THHN · IP65 DC/AC' },
      { label: 'Cultivo marino', value: '5 parcelas Kappaphycus alvarezii' },
      { label: 'Inversión total', value: '$10.440 USD (Catálogo Swing Energy)' },
    ],
    abraeNote:
      'Recrea fielmente el emplazamiento costero real de Cubagua con cubierta renovada libre de óxido, mano de obra certificada y cero vaciado de concreto en suelo.',
  },
  dock: {
    id: 'dock',
    title: 'Muelle en L, 5 Parcelas de Algas y Estación USB 10p',
    subtitle: 'Iluminación nocturna (C3) y carga comunitaria para pescadores (C4) — Circuito 1',
    cameraPreset: 'dock',
    phaseLabel: 'Circuito 1 · Luminarias (C3) + Cargadores USB (C4)',
    budgetUsd: 265,
    budgetBreakdown: [
      { item: 'Estación USB 10 puertos IP65 (150 W · Pescadores · C4)', priceUsd: 145 },
      { item: '8 Luminarias / Balizas LED marinas IP65 (muelle en L + Casa UDO · C3)', priceUsd: 120 },
    ],
    previewImageUrl: '/src/assets/images/pier_usb_seaweed_render_1796919345573.jpg',
    specs: [
      { label: 'Apoyo comunitario', value: 'Estación USB 10 puertos (150 W · C4)' },
      { label: 'Seguridad muelle', value: 'Balizas LED marinas IP65 en C3 (Circuito 1)' },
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
      'Evidencia en sitio del zinc oxidado previo que se sustituye por un techo renovado Galvalume/Aluzinc para soportar el arreglo solar 2S2P.',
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
    equipment: 'Panel Solar TOPCon N-Type 700 W STC (529 W NOCT · Catálogo Swing pág. 33)',
    explicitSpec:
      '4 módulos 700 W STC (132 celdas · 2384×1303×35 mm · 37,9 kg) operando a 529 W NOCT (Vmp 37,8 V · Imp 14 A · Voc 45,4 V · Isc 14,91 A → 2,80 kWp STC / 2,12 kW NOCT). 0 sobrantes en MPPT.',
    feedsWhat:
      'Cosecha primaria de 10,58 kWh/día con 5 HSP de diseño en Cubagua (4 × 529 W × 5 HSP = 10,58 kWh/día), cubriendo el 104% de la demanda diaria.',
    quantity: 4,
    unit: 'uds.',
    unitPriceUsd: 420,
    marineProtection: 'Vidrio templado AR + caja IP68 + marco anodizado 25 años garantía.',
  },
  {
    id: 'bom-mppt',
    category: 'Conversión y Almacenamiento',
    equipment: 'Controlador Solar MPPT 100 A / 150 V (Catálogo Swing pág. 37)',
    explicitSpec:
      '12/24/48 V Auto · 100 A carga máx. · 150 V FV máx. (590×425×365 mm). Soporta hasta 3 paneles/string (150/45,4 = 3) × 6 arreglos en paralelo (100/14,91 = 6) = 18 paneles máx. (14 libres).',
    feedsWhat:
      'Regula la energía del arreglo 2S2P (90,8 Voc · 29,82 A Isc) hacia el bus DC de 48 V protegiendo la batería LiFePO4.',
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
      '1 unidad modular Rack 48 V / 200 Ah = 9,60 kWh nominales (42–54,8 V · 200 A carga / 200 A descarga · 7,68 kWh útiles al 80% DoD, >6.000 ciclos). Dimensionada para 10 horas de respaldo.',
    feedsWhat:
      'Garantiza 10 horas de respaldo operativo nocturno y estabilidad para nevera, enlace satelital 24h, radio VHF, ventiladores y 8 LEDs.',
    quantity: 1,
    unit: 'ud.',
    unitPriceUsd: 2915,
    marineProtection: 'Celdas selladas LiFePO4 en rack metálico sin emisión de gases ácidos corrosivos.',
  },
  {
    id: 'bom-inverter',
    category: 'Conversión y Almacenamiento',
    equipment: 'Inversor Híbrido Swing SPI Series 5 kW (Catálogo Swing pág. 29)',
    explicitSpec:
      '1 unidad de 5 kW elegida frente a 4,99 kW requeridos (FP 1 · 110/120V y 220/240V · 50/60 Hz). Onda senoidal pura · Rango pico 20 ms: 15.000 W vs. 3.980 W calculados (×4).',
    feedsWhat:
      'Energiza el tablero AC 120 V completo en 3 circuitos: Cto. 1 (8 LED + ventiladores + comms + USB 10p + reserva), Cto. 2 (nevera 180W/720W) y Cto. 3 (bomba 1/2 HP 400W/1600W).',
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
      'Sustituye la cubierta de zinc oxidada creando una superficie firme, fresca y estanca para instalar los 4 paneles solares 700 W STC sobre Casa UDO.',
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
      'Fija mecánicamente los 4 paneles de 700 W sobre el techo Galvalume contra ráfagas alisias (>90 km/h) sin corrosión galvánica.',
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
      'Cuadrilla técnica en isla (4 jornadas): desmontaje seguro del zinc oxidado, nivelación de correas, instalación de cubierta Galvalume sellada y fijación coplanar del arreglo 2S2P.',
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
      'Rollo cable solar H1Z2Z2-K 6 mm² negro/rojo (Catálogo Swing $330), tramo 10 mm² MPPT, cable cobre estañado AWG 2/0 + MC4, conductores THHN AWG 8/10/12/14 (3 circuitos) y AWG 6 verde PE en PVC Sch 40 UV.',
    feedsWhat:
      'Conecta sin caídas de tensión ni recalentamiento el arreglo del techo, la combinadora PV, el MPPT, el banco de baterías 48 V, el inversor SPI y los 4 ramales en Casa UDO y muelle.',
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
      'Combinadora PV IP65 (2× fusibles gPV 20A + seccionador 1000V 40A + DPS Tipo II); Gabinete breakers DC (63A PV, 125A MPPT, MCCB 125A baterías, DPS DC); Tablero AC NEMA 4X (Main 50A + GFCI 30mA + DPS AC + breakers DIN C1 20A C, C2 20A C, C3 15A, C4 20A).',
    feedsWhat:
      'Protege cada etapa contra arcos DC, cortocircuitos, arranques inductivos y fugas a tierra, aislando independientemente Circuito 1, Circuito 2 (Neveras) y Circuito 3 (Bomba 1/2 HP).',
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
      'Drena descargas atmosféricas y fallas de aislamiento del techo Galvalume, marco de paneles, DPS PV/AC, gabinetes IP65 y neutro/tierra del tablero 120 V.',
    quantity: 1,
    unit: 'sistema',
    unitPriceUsd: 165,
    marineProtection: 'Conectores bimetálicos protegidos con grasa dieléctrica anti-sulfatación marina.',
  },
  {
    id: 'bom-ac-field',
    category: 'Distribución AC y Logística',
    equipment: 'Luminarias LED Marinas (8 uds.), Estación USB 10p IP65 y Puntos de Campo',
    explicitSpec:
      '8 luminarias/balizas LED cálidas IP65 (5 casa/patio + 3 muelle en L), módulo de carga comunitario USB 10 puertos (150 W), tomacorrientes GFCI marinos y cajas de paso estancas.',
    feedsWhat:
      'Ilumina la estación y el muelle en L nocturno (C3) y provee recarga limpia en puerto para pescadores y equipo Revolution Seaweed (C4).',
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
      'Flete marítimo protegido desde Margarita, tendido de cableado, armado y rotulado de breakers 3 circuitos, termografía, prueba de tierra < 5 Ω y capacitación en sitio.',
    feedsWhat:
      'Asegura embarque libre de humedad, puesta en marcha certificada y operación autónoma para 4–8 residentes en Cubagua.',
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
      'Renovación de cubierta con láminas ligeras Aluzinc/Galvalume y montaje coplanar de los 4 paneles sobre rieles de aluminio con fijación AISI 316, logrando cero excavación y cero vaciado de concreto en suelo.',
    quantitativeMargin: '0 m³ de concreto vaciado · Techo renovado · 100% desmontable',
    longTermSustainability:
      'Protege el interior de la estación contra lluvias y salitre mientras permite desmontar o ampliar el arreglo fotovoltaico sin huella en el terreno.',
  },
  {
    id: 'risk-inductive',
    riskDomain: 'Picos de Arranque Inductivos y Estabilidad Eléctrica',
    coastalThreat:
      'El arranque simultáneo de nevera de conservación (180 W → 720 W), bomba de 1/2 HP (400 W → 1.600 W) y 4 ventiladores (200 W → 800 W) podría disparar inversores subdimensionados.',
    engineeringProof:
      'Dimensionamiento conservador con factor ×4 en cargas inductivas (3.980 W pico total) frente a un inversor SPI 5 kW capaz de entregar hasta 15.000 W pico y tablero dividido en 4 circuitos selectivos.',
    quantitativeMargin: '3,77× margen de pico (15.000 W vs 3.980 W) · MPPT 100 A / 150 V (4 de 18 paneles)',
    longTermSustainability:
      'El controlador MPPT interno (100 A / 150 V) admite hasta 6 arreglos en paralelo de 3 paneles en serie (18 paneles en total), dejando 14 paneles de margen libre para expansión.',
  },
  {
    id: 'risk-autonomy',
    riskDomain: 'Continuidad Off-Grid y Respaldo de 10 Horas',
    coastalThreat:
      'Quedar sin respaldo eléctrico durante las 10 horas críticas nocturnas o en jornadas de abastecimiento (8 personas + estación USB comunitaria).',
    engineeringProof:
      'Generación de 10,58 kWh/día (4 × 529 W NOCT × 5 HSP) frente a 10,18 kWh/día de demanda, respaldada por batería LiFePO4 48 V / 200 Ah (9,60 kWh nominales · 7,68 kWh útiles al 80% DoD).',
    quantitativeMargin: '104% cobertura solar diaria · 10 h respaldo garantizado · >6.000 ciclos LiFePO4',
    longTermSustainability:
      'Las celdas LiFePO4 operan más de 12–15 años conservando >80% de capacidad, superando por 4× la vida útil de baterías plomo-ácido en clima cálido.',
  },
  {
    id: 'risk-diesel',
    riskDomain: 'Sostenibilidad Ecológica y Económica vs. Planta a Combustible',
    coastalThreat:
      'Operar plantas a gasolina o diésel en Cubagua implica pagar $0,50/L en Margarita + flete de bidones en lancha (~$45/mes) + mantenimiento corrosivo (~$75–$85/mes), además de ruido y riesgo de derrame sobre las parcelas de Kappaphycus alvarezii.',
    engineeringProof:
      'Sistema 100% silencioso y libre de hidrocarburos junto al cultivo marino. Ahorra ~$2.303–$2.462/año en combustible/logística y habilita mayor cosecha de Kappaphycus seca ($200–$600/t), recuperando los $10.440 USD en ~2,2 años (o ~4,4 años solo por ahorro de gasolina).',
    quantitativeMargin: '0 derrames sobre Kappaphycus · ~$2.462/año ahorrados vs. gasolina Margarita',
    longTermSustainability:
      'Hasta +$37.000 USD de beneficio neto proyectado a 10 años en operación activa de la granja, sirviendo de modelo replicable en Nueva Esparta.',
  },
];

export const ENERGY_FLOW_STAGES: EnergyFlowStage[] = [
  {
    step: '01',
    stageTitle: 'Captación Solar',
    equipmentName: '4 × Paneles 700 W STC (529 W NOCT · Arreglo 2S2P en Techo Renovado)',
    electricalValues: '2,80 kWp STC / 2,12 kW NOCT · 75,6 Vmp / 90,8 Voc · 28,0 A Imp / 29,82 A Isc',
    protectionAndCable: 'Techo Galvalume + Tornillería AISI 316 · Cable H1Z2Z2-K 6 mm²',
    feedsTarget: 'Entrega 10,58 kWh/día promedio (5 HSP Cubagua) hacia caja combinadora.',
  },
  {
    step: '02',
    stageTitle: 'Protección String DC',
    equipmentName: 'Caja Combinadora Hermética IP65',
    electricalValues: '2 Strings 2S2P hasta 1.000 V DC · Pérdida < 1,5%',
    protectionAndCable: '2× Fusibles gPV 20 A · Seccionador DC 40 A · DPS Tipo II + Tierra COVENIN 200',
    feedsTarget: 'Aísla fallas por string y protege el controlador ante sobretensiones costeras.',
  },
  {
    step: '03',
    stageTitle: 'Regulación MPPT Interna',
    equipmentName: 'MPPT Interno 100 A / 150 Vcs (Bus 48 V)',
    electricalValues: 'Soporta 6 arreglos // × 3 paneles/string = 18 paneles máx. · 0 sobrantes',
    protectionAndCable: 'Breaker DC 63 A entrada · Breaker DC 125 A salida · H1Z2Z2-K 10 mm²',
    feedsTarget: 'Opera a 90,8 Voc (<150 Vcs) y 29,82 A Isc (<100 A), con espacio para 14 paneles extra.',
  },
  {
    step: '04',
    stageTitle: 'Almacenamiento 48 V',
    equipmentName: '1 × Batería LiFePO4 48 V / 200 Ah (BMS Integrado)',
    electricalValues: '48 V nominal · 9,60 kWh totales · 7,68 kWh útiles (80% DoD · 10 h respaldo)',
    protectionAndCable: 'Cable cobre estañado AWG 2/0 · Breaker MCCB 125 A · Gabinete IP65',
    feedsTarget: 'Garantiza 10 horas continuas de respaldo nocturno y reserva climática.',
  },
  {
    step: '05',
    stageTitle: 'Inversión DC → AC',
    equipmentName: '1 × Inversor Swing Energy SPI 5 kW (Req. 4,99 kW)',
    electricalValues: 'Salida 120 V AC / 60 Hz · 5.000 W cont. · 15.000 W pico arranque',
    protectionAndCable: 'Acometida AWG 8 THHN · Breaker Principal AC 50 A · Diferencial GFCI',
    feedsTarget: 'Absorbe sin caídas los 3.980 W de pico inductivo (×4) y alimenta el tablero AC.',
  },
  {
    step: '06',
    stageTitle: 'Distribución en 3 Circuitos',
    equipmentName: 'Tablero AC 120 V Separado en 3 Circuitos (Cto. 1 · Cto. 2 · Cto. 3)',
    electricalValues: 'Cto. 1: 1.060 W (C3+C4) · Cto. 2: 180 W (C1) · Cto. 3: 400 W (C2)',
    protectionAndCable: 'Cto. 1 [C3 15A + C4 20A GFCI] · Cto. 2 [C1 20A C] · Cto. 3 [C2 20A C]',
    feedsTarget: 'Separa luminarias/tomas/cargadores (Cto. 1) de neveras (Cto. 2) y bomba 1/2 HP (Cto. 3).',
  },
  {
    step: '07',
    stageTitle: 'Cargas Finales Alimentadas',
    equipmentName: 'Estación UDO / Revolution Seaweed + Muelle en L',
    electricalValues: 'Cto. 1: 7.980 Wh · Cto. 2: 1.800 Wh · Cto. 3: 400 Wh (10,18 kWh/día)',
    protectionAndCable: 'Canalización PVC Schedule 40 UV · Luminarias y tomas exteriores IP65',
    feedsTarget:
      'Cto. 1 (8 LEDs, 4 Ventiladores, Internet, Radio VHF, USB 10p, Reserva), Cto. 2 (Nevera) y Cto. 3 (Bomba 1/2 HP).',
  },
];

export const PROJECT_PROBLEM_POINTS = [
  {
    code: '01',
    title: 'Granja de Kappaphycus alvarezii subaprovechada por falta de electricidad',
    detail:
      'En Cubagua opera una granja marina de Kappaphycus alvarezii (fuente de kappa-carragenina con ciclos de 45 días), pero sin electricidad continua no existen condiciones óptimas (frío, agua, ventilación, luz nocturna y comunicaciones) para que más operarios permanezcan en la isla.',
  },
  {
    code: '02',
    title: 'Costo real de combustible en Margarita ($0,50/L), flete en lancha y riesgo ecológico',
    detail:
      'Isla de Cubagua carece de acometida submarina. Operar plantas a gasolina o diésel exige surtir a $0,50/L en Margarita, trasladar 6–9 bidones/mes en lancha y asumir alto mantenimiento por salitre (~$2.303–$2.462/año), con riesgo de derrames sobre las 5 parcelas.',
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
    focus: 'Granja Kappaphycus en Cubagua, reto energético y solución en 3 circuitos',
    accentHex: '#0B7A88',
  },
  {
    id: 'tecnica',
    step: '02',
    label: 'Ingeniería Fotovoltaica',
    shortLabel: 'Ingeniería FV',
    focus: '4×529 W NOCT, SPI 5 kW, 48 V/200 Ah, MPPT 100 A, unifilar y 24h',
    accentHex: '#0284C7',
  },
  {
    id: 'social',
    step: '03',
    label: 'Impacto Social',
    shortLabel: 'Social',
    focus: 'Habitabilidad 24/7 (4→8 pers.), VHF, USB 10p y apoyo a pescadores',
    accentHex: '#0EA5E9',
  },
  {
    id: 'ambiental',
    step: '04',
    label: 'Impacto Ambiental',
    shortLabel: 'Ambiental',
    focus: '3,98–4,72 t CO₂/año evitadas, combustible, km, árboles y ABRAE',
    accentHex: '#10B981',
  },
  {
    id: 'economico',
    step: '05',
    label: 'Impacto Económico y ROI',
    shortLabel: 'Económico / ROI',
    focus: 'Swing Energy ($10.440), Margarita $0,50/L y cosecha Kappaphycus',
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
    'Sin refrigeración confiable para alimentos ni muestras biológicas; agua sin bombeo automático desde los 3 tanques.',
    'Oscuridad nocturna en casa y muelle en L; incomunicación ante emergencias marítimas y dependencia de bidones de combustible.',
    'Pescadores locales y trabajadores independientes sin punto limpio de recarga para teléfonos, linternas ni radios.',
  ],
  afterState: [
    'Habitabilidad óptima 24/7: condiciones dignas para 4 residentes fijos y hasta 8 personas en jornadas de cosecha y abastecimiento.',
    'Cadena de frío autónoma (Circuito 2) y bombeo de agua 1/2 HP (Circuito 3) aislados eléctricamente para cero interrupciones.',
    'Seguridad nocturna con 8 LEDs IP65, 4 ventiladores, internet satelital 24 h y radio VHF marino conectado con Margarita.',
    'Estación comunitaria USB 10 puertos IP65 en el muelle en L para pescadores, visitantes y equipo de Revolution Seaweed.',
  ],
  pillars: [
    {
      code: '01',
      title: 'Permanencia Continua en la Granja de Algas',
      metric: '4 → 8 personas en operación',
      description:
        'Resuelve el cuello de botella humano de Cubagua: al proveer ventilación, agua bombeada, luz y refrigeración, permite que más técnicos y cultivadores permanezcan en la isla atendiendo las 5 parcelas marinas a máxima capacidad.',
    },
    {
      code: '02',
      title: 'Salud, Conservación y Seguridad Nocturna',
      metric: '24 h cadena de frío + 8 LEDs',
      description:
        'Asegura conservación inocua de víveres y muestras científicas en circuito dedicado (Cto. 2) e ilumina la estación y el muelle en L para embarque y desembarque seguro sin ruido ni humos tóxicos.',
    },
    {
      code: '03',
      title: 'Conectividad Insular y Emergencias Marítimas',
      metric: 'Internet 24 h + Radio VHF',
      description:
        'Mantiene enlace satelital permanente (60 W × 24 h) y radio marino VHF (30 W × 12 h) con Margarita y capitanía de puerto, elevando la seguridad ocupacional de todo el personal en isla.',
    },
    {
      code: '04',
      title: 'Apoyo Comunitario e Impulso Académico',
      metric: 'Estación USB 10p + Casa UDO',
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
    pillar: 'Rigor Fotovoltaico (NOCT vs. STC)',
    thesis: 'Dimensionamiento en condición térmica real NOCT, nunca en laboratorio STC',
    proof:
      'Aunque cada módulo es de 700 W STC, en el calor costero de Cubagua calculamos con su salida real NOCT de 529 W (Vmp 37,8 V · Imp 14 A). Con 4 paneles y 5 HSP conservadoras cosechamos 10,58 kWh/día frente a 10,18 kWh/día de demanda (104% de cobertura real).',
    impact: 'Elimina el error clásico de quedarse corto en días calurosos y asegura recarga completa diaria.',
  },
  {
    code: '02',
    pillar: 'Robustez Eléctrica y Arranques ×4',
    thesis: 'Inversor de 5 kW (Req. 4,99 kW) + Batería LiFePO4 48 V / 200 Ah para 10 h de respaldo',
    proof:
      'El cálculo exige 4,99 kW y se elige 1 unidad de 5 kW (pico 15.000 W frente a 3.980 W inductivos ×4 = holgura de 3,77×). La batería LiFePO4 48 V / 200 Ah entrega 9,60 kWh nom. (7,68 kWh útiles al 80% DoD) con >6.000 ciclos y cero emisión de gases ácidos.',
    impact: 'Garantiza arranque simultáneo de bomba 1/2 HP + nevera sin caídas y >12 años de vida útil del banco.',
  },
  {
    code: '03',
    pillar: 'Selectividad e Ingeniería Marina',
    thesis: 'Tablero dividido en 3 circuitos independientes + blindaje anticorrosivo C5-M',
    proof:
      'Cto. 1 (Luminarias, Tomas, Comms, USB 10p con GFCI), Cto. 2 (Neveras 20 A curva C) y Cto. 3 (Bomba 1/2 HP 20 A curva C). Todo dentro de sala técnica cerrada IP65 con ventilación louver, tornillería AISI 316, cable H1Z2Z2-K y tierra COVENIN 200 < 5 Ω.',
    impact: 'Un cortocircuito en el muelle o mantenimiento de la bomba jamás apaga la cadena de frío.',
  },
  {
    code: '04',
    pillar: 'Sostenibilidad ABRAE y Clima',
    thesis: 'Cero concreto en suelo protegido y 3,98–4,72 toneladas de CO₂ evitadas al año',
    proof:
      'Se renueva el techo oxidado de Casa UDO con Galvalume ligero (0 m³ concreto, 100% desmontable). Evita quemar 1.486 L de diésel (74 bidones) o 2.044 L de gasolina (102 bidones) al año, eliminando derrames sobre las parcelas de Kappaphycus alvarezii.',
    impact: 'Protege un ecosistema ABRAE y potencia el cultivo de algas regenerativas (carbono azul).',
  },
  {
    code: '05',
    pillar: 'Rentabilidad (ROI) y Escalabilidad',
    thesis: 'Inversión oficial Swing Energy ($10.440) recuperable en 2,2 años con 14 paneles libres',
    proof:
      'Con precios verificados del catálogo Swing Energy (incluyendo Rack 48 V/200 Ah a $2.915), el sistema se paga en ~4,4 años solo ahorrando gasolina en Margarita ($0,50/L + flete + mant.), o en ~2,2 años al sumar +1 t seca/mes de Kappaphycus ($200/t local). El MPPT admite hasta 18 paneles.',
    impact: 'Convierte un gasto perpetuo en combustible en un activo productivo que multiplica cosechas.',
  },
];

export const JURY_QA_ITEMS = [
  {
    question: '¿Por qué usar 4 paneles de 700 W STC (529 W NOCT) y no menos paneles para abaratar costos?',
    answer:
      'Porque en el clima cálido de Cubagua la celda trabaja cerca de 45–50 °C (condición NOCT = 529 W reales, no 700 W de laboratorio). Con 4 paneles a 5 HSP producimos 10,58 kWh/día para cubrir 10,18 kWh/día (104%). Con 3 paneles solo obtendríamos 7,94 kWh/día y la batería se descargaría progresivamente en menos de 4 días.',
    keyMetric: '4 × 529 W × 5 HSP = 10,58 kWh/día (104% cobertura)',
  },
  {
    question: '¿Qué ocurre si la granja de Kappaphycus crece y necesitan más paneles o personal?',
    answer:
      'El controlador MPPT 100 A / 150 V (catálogo Swing pág. 37) admite hasta 6 arreglos en paralelo por 3 paneles en serie = 18 paneles máximos. Hoy instalamos solo 4 (22% de su capacidad, 0 sobrantes), por lo que podemos agregar hasta 14 paneles y módulos rack 48 V en paralelo sin cambiar el controlador ni el inversor.',
    keyMetric: '18 paneles máx. en MPPT · 14 libres para expansión',
  },
  {
    question: '¿Por qué batería Rack LiFePO4 48 V / 200 Ah ($2.915) y no baterías de plomo-ácido más baratas?',
    answer:
      'En temperaturas costeras elevadas las baterías plomo-ácido duran 1,5–2,5 años (50% DoD útil), emiten gases corrosivos y requerirían 4–5 reemplazos en 10 años (terminando más caras y dejando plomo tóxico en zona ABRAE). La Rack LiFePO4 48 V / 200 Ah Swing Energy ofrece 9,6 kWh (7,68 kWh útiles), 200 A carga/descarga y >6.000 ciclos (~12–15 años).',
    keyMetric: 'Pág. 25 Catálogo Swing · 9,6 kWh · >6.000 ciclos · 10 h',
  },
  {
    question: '¿Qué sucede si hay un día muy nublado o si todos los equipos arrancan al mismo tiempo?',
    answer:
      'En arranques simultáneos (nevera 720 W + bomba 1/2 HP 1.600 W + ventiladores 800 W + resto = 3.980 W pico ×4), el inversor SPI 5 kW (catálogo pág. 29) tolera hasta 15.000 W pico en 20 ms (margen 3,77×). En nubosidad prolongada, el tablero de 3 circuitos permite aislar Cto. 1 o Cto. 3 preservando 100% la cadena de frío (Cto. 2) y VHF.',
    keyMetric: '3,77× holgura de pico · Selectividad en 3 circuitos',
  },
  {
    question: '¿Cómo garantizan que el salitre de Cubagua (< 25 m del mar) no destruya la instalación?',
    answer:
      'El proyecto incluye cuatro barreras marinas reales: (1) renovación del techo oxidado por Galvalume C5-M, (2) rieles AL6005-T5 con tornillería 100% acero inoxidable AISI 316, (3) sala técnica cerrada con puerta y rejillas louver + gabinetes herméticos IP65 / NEMA 4X, y (4) cable solar Swing 6 mm² (pág. 40) con puesta a tierra Copperweld < 5 Ω.',
    keyMetric: 'AISI 316 + IP65 + Cable Solar 6 mm² + Galvalume C5-M',
  },
  {
    question: '¿Cómo se justifica el ROI de $10.440 USD si la gasolina en Margarita cuesta $0,50/L?',
    answer:
      'En Margarita la gasolina internacional cuesta $0,50/L, pero en Cubagua se suma el flete marítimo de 102 bidones/año (~$540/año) y mantenimiento severo por salitre (~$900/año), sumando ~$2.462/año solo en planta. Más importante aún: la luz permite que más personal permanezca y coseche al menos +1 t seca/mes extra de Kappaphycus alvarezii ($200/t local o $600/t exportación), bajando el retorno a solo 1,7–2,2 años.',
    keyMetric: 'Payback 2,2 años (granja activa) · 4,4 años (solo gasolina)',
  },
];

export const PROJECT_OBJECTIVES = {
  general:
    'Diseñar e implementar una micro-red fotovoltaica Off-Grid de 48 V DC / 120 V AC separada en 3 circuitos independientes, montada sobre un techo renovado Galvalume con sala técnica cerrada y ventilada, para garantizar autonomía energética limpia y sostenible en la Estación UDO / Revolution Seaweed de Isla de Cubagua.',
  specific: [
    {
      code: '01',
      title: 'Renovación de cubierta y captación 2S2P sin concreto en suelo',
      description:
        'Sustituir las láminas oxidadas de Casa UDO por cubierta termo-reflectiva Galvalume con 4 paneles de 700 W STC (529 W NOCT · 2,80 kWp) fijados con tornillería AISI 316.',
    },
    {
      code: '02',
      title: 'Separación física del tablero AC en 3 circuitos independientes',
      description:
        'Aislar Circuito 1 (luminarias LED, tomas, comunicaciones y estación USB 10p), Circuito 2 (neveras de conservación) y Circuito 3 (bomba hídrica 1/2 HP) para evitar caídas por arranques inductivos.',
    },
    {
      code: '03',
      title: 'Sala técnica cerrada con puerta marina y ventilación cruzada',
      description:
        'Resguardar el inversor de 5 kW (100 A / 150 V), protecciones DC/AC y batería LiFePO4 48 V / 200 Ah (9,60 kWh · 10 h respaldo) dentro de un recinto cerrado con puerta de acceso y rejillas louver anticorrosivas.',
    },
    {
      code: '04',
      title: 'Validación técnica, simulación 24h y presupuesto oficial Swing Energy',
      description:
        'Modelar el cuadro de carga interactivo, la curva solar de 5 HSP en Cubagua, la justificación de dimensionamiento (18 paneles máx. en MPPT · 0 sobrantes) y el presupuesto oficial de $10.440 USD.',
    },
  ],
};

export const PROJECT_TESTIMONIALS = [
  {
    quote:
      'Separar la cadena de frío y la bomba de trasvase en circuitos independientes dentro de un tablero protegido nos da tranquilidad real cuando operamos con 8 personas en jornada de abastecimiento.',
    author: 'Prof. Miguelis Gil',
    role: 'Facilitación y Tutoría Académica del Proyecto',
    metric: '100% aislamiento entre Circuito 2 (Neveras) y Circuito 3 (Bomba 1/2 HP)',
  },
  {
    quote:
      'Eliminar la planta a combustión y sumar iluminación LED junto a la estación USB de 10 puertos en el muelle en L permite mayor permanencia en el cultivo de Kappaphycus alvarezii sin riesgo de derrames.',
    author: 'Equipo Revolution Seaweed',
    role: 'Operación Acuícola · Granja de Kappaphycus Cubagua',
    metric: '0 derrames de combustible · ~$2.462 USD/año ahorrados vs. gasolina',
  },
  {
    quote:
      'Cerrar la sala técnica con puerta metálica y ventilación por rejillas louver protege la inversión del inversor de 5 kW y la batería 48 V / 200 Ah frente al salitre directo sin perder disipación térmica.',
    author: 'Prof. Luis, Ricardo Mujica, Ulises Linares y Juan Rivas',
    role: 'Asesoría Técnica de Ingeniería',
    metric: '5 HSP Cubagua · 10 h respaldo (9,60 kWh · 0 paneles sobrantes)',
  },
];



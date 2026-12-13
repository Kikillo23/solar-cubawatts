import {
  BASELINE_EQUIPMENT,
  ENVIRONMENTAL_FACTORS,
  PROJECT_METADATA,
  SWING_PANEL_CATALOG,
} from '../data/cubawattsBaseline';
import {
  CircuitId,
  EquipmentRecommendation,
  LoadItem,
  SizingSummary,
  SwingEquipmentSpec,
} from '../types/solar';

export const SWING_INVERTER_CATALOG = [
  {
    id: 'spi-1.5kw',
    label: 'Swing Energy SPI 1,5 kW Off-Grid (Pico 4,5 kW)',
    nominalW: 1500,
    surgeW: 4500,
    priceUsd: 565,
  },
  {
    id: 'spi-3kw',
    label: 'Swing Energy SPI 3 kW Off-Grid (Pico 9 kW)',
    nominalW: 3000,
    surgeW: 9000,
    priceUsd: 1030,
  },
  {
    id: 'spi-5kw',
    label: 'Swing Energy SPI 5 kW Off-Grid (Pico 15 kW)',
    nominalW: 5000,
    surgeW: 15000,
    priceUsd: 1565,
  },
  {
    id: 'spi-10kw-2x',
    label: '2 × Swing Energy SPI 5 kW Paralelo (10 kW / Pico 30 kW)',
    nominalW: 10000,
    surgeW: 30000,
    priceUsd: 3130,
  },
  {
    id: 'sp-12kw',
    label: 'Swing Energy SP Series 12 kW Híbrido (Pico 36 kW)',
    nominalW: 12000,
    surgeW: 36000,
    priceUsd: 3380,
  },
];

export const SWING_BATTERY_CATALOG = [
  {
    id: 'bat-48v-200ah',
    label: 'Batería de Litio Rack LiFePO4 48 V / 200 Ah (9,6 kWh · Catálogo pág. 25)',
    unitAh: 200,
    unitVoltageV: 48,
    unitPriceUsd: 2915,
  },
  {
    id: 'bat-100ah',
    label: 'Swing Energy LiFePO4 12,8 V / 100 Ah (bloque 4S)',
    unitAh: 100,
    unitVoltageV: 12.8,
    unitPriceUsd: 380,
  },
  {
    id: 'bat-200ah-12v',
    label: 'Swing Energy LiFePO4 12,8 V / 200 Ah (bloque 4S)',
    unitAh: 200,
    unitVoltageV: 12.8,
    unitPriceUsd: 735,
  },
  {
    id: 'bat-300ah',
    label: 'Swing Energy LiFePO4 12,8 V / 300 Ah (bloque 4S)',
    unitAh: 300,
    unitVoltageV: 12.8,
    unitPriceUsd: 840,
  },
];

export const SWING_MPPT_CATALOG = [
  {
    id: 'mppt-60a',
    label: 'Controlador Solar Swing MPPT 60 A (48 V)',
    maxAmps: 60,
    priceUsd: 215,
  },
  {
    id: 'mppt-80a',
    label: 'Controlador Solar Swing MPPT 80 A (48 V)',
    maxAmps: 80,
    priceUsd: 365,
  },
  {
    id: 'mppt-100a',
    label: 'Controlador Solar Swing MPPT 100 A (48 V)',
    maxAmps: 100,
    priceUsd: 380,
  },
  {
    id: 'mppt-200a',
    label: '2 × Controlador Solar Swing MPPT 100 A (200 A)',
    maxAmps: 200,
    priceUsd: 760,
  },
  {
    id: 'mppt-300a',
    label: '3 × Controlador Solar Swing MPPT 100 A (300 A)',
    maxAmps: 300,
    priceUsd: 1140,
  },
];

/**
 * Calcula la irradiancia solar relativa normalizada (0..1) según la hora del día en Cubagua (lat ~10.8°N).
 * Amanecer 06:00, mediodía solar 12:00, ocaso 18:00 (de noche 18:00–06:00 genera estrictamente 0 W).
 */
export function getSolarIrradianceFactor(hourOfDay: number): number {
  if (hourOfDay <= 6.0 || hourOfDay >= 18.0) return 0;
  const normalized = (hourOfDay - 6.0) / (18.0 - 6.0);
  // Curva senoidal suavizada ligeramente aplanada al mediodía tropical
  const sine = Math.sin(normalized * Math.PI);
  return Math.max(0, Math.min(1, Math.pow(sine, 0.85)));
}

/**
 * Calcula la curva estimada de Estado de Carga (SoC %) del banco LiFePO4 48V según la hora.
 */
export function estimateBatterySocPct(
  hourOfDay: number,
  dailyLoadKwh: number,
  dailyGenKwh: number,
  usableBatteryKwh: number,
): number {
  const netBalance = dailyGenKwh - dailyLoadKwh;
  const baseMinSoc = Math.max(25, 42 - Math.max(0, -netBalance) * 4);
  if (hourOfDay < 6.5) {
    // Descarga nocturna progresiva
    const nightProgress = (hourOfDay + 5.5) / 12;
    return Math.round(Math.max(22, 86 - nightProgress * (dailyLoadKwh / Math.max(1, usableBatteryKwh)) * 45));
  }
  if (hourOfDay <= 15.5) {
    // Carga solar diurna
    const chargeProgress = (hourOfDay - 6.5) / 9.0;
    const targetPeak = Math.min(100, baseMinSoc + (dailyGenKwh / Math.max(1, usableBatteryKwh)) * 55);
    return Math.round(baseMinSoc + (targetPeak - baseMinSoc) * Math.sin((chargeProgress * Math.PI) / 2));
  }
  // Tarde/noche post pico solar
  const eveningProgress = (hourOfDay - 15.5) / 8.5;
  const peakSoc = Math.min(100, baseMinSoc + (dailyGenKwh / Math.max(1, usableBatteryKwh)) * 55);
  return Math.round(Math.max(24, peakSoc - eveningProgress * (dailyLoadKwh / Math.max(1, usableBatteryKwh)) * 38));
}

export function calculateSystemSizing(
  loads: LoadItem[],
  equipment: SwingEquipmentSpec,
  hourOfDay: number,
  hspCubagua: number = PROJECT_METADATA.hspCubagua,
  supplyDayMode: boolean = false,
): SizingSummary {
  const selectedPanel =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];

  const circuitBreakdown: SizingSummary['circuitBreakdown'] = {
    C1: { nominalW: 0, peakW: 0, dailyWh: 0, currentA120V: 0, activeCount: 0 },
    C2: { nominalW: 0, peakW: 0, dailyWh: 0, currentA120V: 0, activeCount: 0 },
    C3: { nominalW: 0, peakW: 0, dailyWh: 0, currentA120V: 0, activeCount: 0 },
    C4: { nominalW: 0, peakW: 0, dailyWh: 0, currentA120V: 0, activeCount: 0 },
  };

  let totalNominalW = 0;
  let totalPeakW = 0;
  let totalDailyWh = 0;
  let phantomDailyWh = 0;
  let phantomNominalW = 0;

  for (const item of loads) {
    if (!item.enabled) continue;

    // En día de abastecimiento (8 personas) aumenta levemente uso de estación USB y ventilación si está activo
    const effectiveHours =
      supplyDayMode && item.id === 'estacion-usb-10'
        ? Math.min(12, item.hoursPerDay + 2)
        : item.hoursPerDay;

    const demandFactor = item.demandFactor ?? 1;
    const itemNominal = item.quantity * item.unitPowerW * demandFactor;
    const itemPeak = itemNominal * item.surgeFactor;
    const itemWh = itemNominal * effectiveHours;

    if (item.isPhantom) {
      // El consumo fantasma del inversor en vacío (45 W × 24 h = 1,08 kWh/día)
      // se integra en la potencia consumida total (3.495 W pico · 1.455 W nom.) tal como en la hoja de cálculo
      phantomNominalW += itemNominal;
      phantomDailyWh += itemWh;
      totalNominalW += itemNominal;
      totalPeakW += itemPeak;
      totalDailyWh += itemWh;
      const cb = circuitBreakdown[item.circuitId];
      cb.nominalW += itemNominal;
      cb.peakW += itemPeak;
      cb.dailyWh += itemWh;
      continue;
    }

    totalNominalW += itemNominal;
    totalPeakW += itemPeak;
    totalDailyWh += itemWh;

    const cb = circuitBreakdown[item.circuitId];
    cb.nominalW += itemNominal;
    cb.peakW += itemPeak;
    cb.dailyWh += itemWh;
    cb.activeCount += item.quantity;
  }

  (['C1', 'C2', 'C3', 'C4'] as CircuitId[]).forEach((cid) => {
    circuitBreakdown[cid].currentA120V =
      circuitBreakdown[cid].nominalW / equipment.inverterVoltageAc;
  });

  const totalDailyKwh = totalDailyWh / 1000;

  const pvArrayWatts = equipment.panelCount * selectedPanel.powerW;
  const pvArrayKwp = pvArrayWatts / 1000;
  const panelNoctW =
    selectedPanel.noctPowerW ??
    Math.round(selectedPanel.powerW * PROJECT_METADATA.systemEfficiency);
  const pvNoctWatts = equipment.panelCount * panelNoctW;
  const pvNoctKw = pvNoctWatts / 1000;
  // Con especificación NOCT directa: Energía diaria = P_noct * HSP
  const pvDailyGenerationKwh = pvNoctKw * hspCubagua;
  const pvCoverageRatio =
    totalDailyKwh > 0 ? pvDailyGenerationKwh / totalDailyKwh : 1;

  const arrayVocV = selectedPanel.vocV * equipment.seriesCount;
  const arrayVmpV = selectedPanel.vmpV * equipment.seriesCount;
  const arrayIscA = selectedPanel.iscA * equipment.parallelStrings;

  // Corriente hacia banco 48V nominal: I_mppt = P_noct / 48 V (o STC / 48 V * 1.25 NEC)
  const mpptCalculatedAmps = pvNoctWatts / 48;
  const mpptSafetyAmps = mpptCalculatedAmps * 1.25;
  const mpptHeadroomAmps = equipment.mpptMaxAmps - mpptSafetyAmps;

  // Verificación exacta de capacidad del controlador MPPT interno (hoja de cálculo)
  const mpptStringsSupported = Math.max(
    1,
    Math.floor(equipment.mpptMaxVoc / selectedPanel.vocV),
  );
  const mpptParallelArraysSupported = Math.max(
    1,
    Math.floor(equipment.mpptMaxAmps / selectedPanel.iscA),
  );
  const mpptTotalPanelsSupported =
    mpptStringsSupported * mpptParallelArraysSupported;
  const mpptSurplusPanels = Math.max(
    0,
    equipment.panelCount - mpptTotalPanelsSupported,
  );

  // Banco 48 V: puede ser 1+ módulos nativos de 48 V o strings 4S de 12.8 V
  const bankEnergyV =
    equipment.batteryUnitVoltageV >= 40
      ? equipment.batteryCount * equipment.batteryUnitVoltageV
      : equipment.batteryCount * equipment.batteryUnitVoltageV;
  const batteryNominalKwh = (bankEnergyV * equipment.batteryUnitAh) / 1000;
  const batteryUsableKwh = batteryNominalKwh * equipment.batteryDodLimit;
  const autonomyDays =
    totalDailyKwh > 0 ? batteryUsableKwh / totalDailyKwh : 0;
  const backupHoursAvailable = autonomyDays * 24;

  const inverterSurgeHeadroomW = equipment.inverterSurgeW - totalPeakW;

  const panel715 =
    SWING_PANEL_CATALOG.find((p) => p.id === 'swing-715w') ??
    SWING_PANEL_CATALOG[2];
  const savingsVs715WUsd =
    selectedPanel.id === 'swing-620w'
      ? (panel715.unitPriceUsd - selectedPanel.unitPriceUsd) *
        equipment.panelCount
      : 0;

  // Simulación instantánea según hora del día usando potencia efectiva NOCT
  const irradiance = getSolarIrradianceFactor(hourOfDay);
  const instantSolarGenerationW = Math.round(pvNoctWatts * irradiance);

  // Carga instantánea típica según franja horaria y circuitos activos
  const isEvening = hourOfDay >= 18.0 || hourOfDay < 6.0;
  const isPumpWindow = hourOfDay >= 9 && hourOfDay <= 11.5;
  let instantLoadW = Math.round(phantomNominalW); // vacío inversor dinámico
  if (circuitBreakdown.C1.nominalW > 0) {
    // Circuito 2: Nevera ciclando (~60% promedio continuo)
    instantLoadW += Math.round(circuitBreakdown.C1.nominalW * 0.6);
  }
  if (circuitBreakdown.C2.nominalW > 0) {
    // Circuito 3: Bomba de agua 1/2 HP en ventana matutina de trasvase
    instantLoadW += isPumpWindow ? circuitBreakdown.C2.nominalW : 0;
  }
  if (circuitBreakdown.C3.nominalW > 0) {
    // Circuito 1: Luminarias LED nocturnas/seguridad
    instantLoadW += isEvening ? circuitBreakdown.C3.nominalW : 0;
  }
  if (circuitBreakdown.C4.nominalW > 0) {
    // Circuito 1: Ventilación, internet 24h, radio VHF, estación USB 10p y reserva
    instantLoadW += Math.round(
      circuitBreakdown.C4.nominalW * (hourOfDay >= 10 && hourOfDay <= 21 ? 0.55 : 0.22),
    );
  }

  const netBatteryFlowW = instantSolarGenerationW - instantLoadW;
  const estimatedSocPct = estimateBatterySocPct(
    hourOfDay,
    totalDailyKwh,
    pvDailyGenerationKwh,
    batteryUsableKwh,
  );

  return {
    totalNominalW,
    totalPeakW,
    totalDailyWh,
    totalDailyKwh,
    phantomDailyWh,
    circuitBreakdown,
    pvArrayWatts,
    pvArrayKwp,
    pvNoctWatts,
    pvNoctKw,
    pvDailyGenerationKwh,
    pvCoverageRatio,
    arrayVocV,
    arrayVmpV,
    arrayIscA,
    mpptCalculatedAmps,
    mpptSafetyAmps,
    mpptHeadroomAmps,
    mpptStringsSupported,
    mpptParallelArraysSupported,
    mpptTotalPanelsSupported,
    mpptSurplusPanels,
    batteryNominalKwh,
    batteryUsableKwh,
    autonomyDays,
    backupHoursAvailable,
    inverterSurgeHeadroomW,
    savingsVs715WUsd,
    instantSolarGenerationW,
    instantLoadW,
    netBatteryFlowW,
    estimatedSocPct,
  };
}

export const DEFAULT_EQUIPMENT = BASELINE_EQUIPMENT;

export interface HourlyProfilePoint {
  hour: number;
  label: string;
  solarW: number;
  loadW: number;
  netFlowW: number;
  batteryAmps48V: number;
  socPct: number;
  batteryKwh: number;
  operationMode: 'Carga Solar' | 'Modo Mixto Sol+Bat' | 'Respaldo-Bat';
}

export interface MonthlyHspPoint {
  month: string;
  hsp: number;
  generationKwh: number;
  demandKwh: number;
  surplusKwh: number;
}

const CUBAGUA_MONTHLY_HSP_BASE = [
  { month: 'Ene', hsp: 4.8 },
  { month: 'Feb', hsp: 5.1 },
  { month: 'Mar', hsp: 5.4 },
  { month: 'Abr', hsp: 5.3 },
  { month: 'May', hsp: 5.1 },
  { month: 'Jun', hsp: 4.9 },
  { month: 'Jul', hsp: 5.1 },
  { month: 'Ago', hsp: 5.3 },
  { month: 'Sep', hsp: 5.2 },
  { month: 'Oct', hsp: 4.8 },
  { month: 'Nov', hsp: 4.5 },
  { month: 'Dic', hsp: 4.5 },
]; // Promedio anual = 5.00 HSP

export function buildMonthlyHspProfile(
  pvArrayKwp: number,
  dailyDemandKwh: number,
  currentHsp: number = PROJECT_METADATA.hspCubagua,
): MonthlyHspPoint[] {
  const scale = currentHsp / PROJECT_METADATA.hspCubagua;
  return CUBAGUA_MONTHLY_HSP_BASE.map((m) => {
    const hsp = Number((m.hsp * scale).toFixed(2));
    const generationKwh = Number(
      (pvArrayKwp * hsp * PROJECT_METADATA.systemEfficiency).toFixed(2),
    );
    const demandKwh = Number(dailyDemandKwh.toFixed(2));
    return {
      month: m.month,
      hsp,
      generationKwh,
      demandKwh,
      surplusKwh: Number((generationKwh - demandKwh).toFixed(2)),
    };
  });
}

function getHourlyLoadWeight(item: LoadItem, hour: number): number {
  if (item.isPhantom || item.hoursPerDay >= 23.5) {
    return 1;
  }
  if (item.id === 'nevera-conservacion' || item.circuitId === 'C1') {
    // Fase 2: Mayor trabajo del compresor en horas cálidas diurnas, ciclado menor nocturno
    return hour >= 10 && hour <= 19 ? 1.25 : 0.85;
  }
  if (item.id === 'bomba-medio-hp' || item.circuitId === 'C2') {
    // Fase 3: Ventana matutina de bombeo (09:00-11:00)
    return hour === 9 || hour === 10 ? 1 : 0.05;
  }
  if (item.circuitId === 'C3') {
    // Fase 1 (C3): Iluminación nocturna 18:00 - 05:00
    return hour >= 18 || hour <= 5 ? 1 : 0;
  }
  if (item.id === 'ventiladores' || /ventilad/i.test(item.name)) {
    // Fase 1 (C4): Ventilación principal entre 11:00 y 22:00
    return hour >= 11 && hour <= 22 ? 1.3 : 0.35;
  }
  if (item.id === 'estacion-usb-10') {
    // Fase 1 (C4): Carga comunitaria pescadores/visitantes 08:00 - 17:00
    return hour >= 8 && hour <= 17 ? 1 : 0;
  }
  if (item.id === 'reserva-operativa') {
    // Herramientas / secado en horario laboral 10:00 - 15:00
    return hour >= 10 && hour <= 15 ? 1 : 0;
  }
  if (item.id === 'radio-vhf') {
    return hour >= 6 && hour <= 19 ? 1 : 0.15;
  }
  // Cargas personalizadas: distribuidas principalmente en horario operativo 07:00 - 21:00
  return hour >= 7 && hour <= 21 ? 1 : 0.2;
}

export function buildHourlySystemProfile(
  loads: LoadItem[],
  equipment: SwingEquipmentSpec,
  hspCubagua: number = PROJECT_METADATA.hspCubagua,
  supplyDayMode: boolean = false,
  irradiancePct: number = 100,
): HourlyProfilePoint[] {
  const selectedPanel =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];
  const panelNoctW =
    selectedPanel.noctPowerW ??
    Math.round(selectedPanel.powerW * PROJECT_METADATA.systemEfficiency);
  const pvNoctKw = (equipment.panelCount * panelNoctW) / 1000;
  const effectiveHsp = hspCubagua * (irradiancePct / 100);
  const pvDailyGenerationWh = pvNoctKw * effectiveHsp * 1000;

  const bankVoltageV = equipment.batteryCount * equipment.batteryUnitVoltageV;
  const batteryNominalKwh = (bankVoltageV * equipment.batteryUnitAh) / 1000;

  // 1) Normalize solar curve across 24 hours so total integral === pvDailyGenerationWh
  const rawSolarWeights = Array.from({ length: 24 }, (_, h) =>
    getSolarIrradianceFactor(h + 0.5),
  );
  const sumSolarWeights = rawSolarWeights.reduce((a, b) => a + b, 0) || 1;
  const hourlySolarW = rawSolarWeights.map(
    (w) => (w / sumSolarWeights) * pvDailyGenerationWh,
  );

  // 2) Distribute each enabled load's daily Wh across its realistic operating hours
  const hourlyLoadW = Array.from({ length: 24 }, () => 0);
  for (const item of loads) {
    if (!item.enabled) continue;
    const effectiveHours =
      supplyDayMode && item.id === 'estacion-usb-10'
        ? Math.min(12, item.hoursPerDay + 2)
        : item.hoursPerDay;
    const demandFactor = item.demandFactor ?? 1;
    const itemDailyWh = item.quantity * item.unitPowerW * demandFactor * effectiveHours;

    const weights = Array.from({ length: 24 }, (_, h) =>
      getHourlyLoadWeight(item, h),
    );
    const weightSum = weights.reduce((a, b) => a + b, 0) || 24;
    for (let h = 0; h < 24; h++) {
      hourlyLoadW[h] += (weights[h] / weightSum) * itemDailyWh;
    }
  }

  // 3) Simulate 24h battery SoC curve starting at a realistic 00:00 equilibrium
  let energyKwh = batteryNominalKwh * 0.68;
  for (let h = 0; h < 24; h++) {
    const netKwh = (hourlySolarW[h] - hourlyLoadW[h]) / 1000;
    const efficiency = netKwh >= 0 ? 0.96 : 1 / 0.94;
    energyKwh = Math.max(
      batteryNominalKwh * 0.12,
      Math.min(batteryNominalKwh, energyKwh + netKwh * efficiency),
    );
  }
  let currentKwh = Math.max(
    batteryNominalKwh * 0.35,
    Math.min(batteryNominalKwh * 0.88, energyKwh),
  );

  return Array.from({ length: 24 }, (_, h) => {
    const solarW = Math.round(hourlySolarW[h]);
    const loadW = Math.round(hourlyLoadW[h]);
    const netFlowW = solarW - loadW;
    const batteryAmps48V = Number((netFlowW / 48).toFixed(1));
    const netKwh = netFlowW / 1000;
    const stepEfficiency = netKwh >= 0 ? 0.96 : 1 / 0.94;
    currentKwh = Math.max(
      batteryNominalKwh * 0.1,
      Math.min(batteryNominalKwh, currentKwh + netKwh * stepEfficiency),
    );
    const socPct = Math.round((currentKwh / batteryNominalKwh) * 100);

    let operationMode: HourlyProfilePoint['operationMode'] = 'Respaldo-Bat';
    if (solarW > 50 && netFlowW >= 0) {
      operationMode = 'Carga Solar';
    } else if (solarW > 50 && netFlowW < 0) {
      operationMode = 'Modo Mixto Sol+Bat';
    }

    return {
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      solarW,
      loadW,
      netFlowW,
      batteryAmps48V,
      socPct,
      batteryKwh: Number(currentKwh.toFixed(2)),
      operationMode,
    };
  });
}

/**
 * Calcula una sugerencia automática completa de equipos Swing Energy 2026
 * a partir del cuadro de cargas activo (kWh/día, W nominal y W pico ×4).
 */
export function recommendSwingEquipment(
  sizing: SizingSummary,
  hspCubagua: number = PROJECT_METADATA.hspCubagua,
  preferredPanelId: string = 'swing-700w',
): EquipmentRecommendation {
  const panelOption =
    SWING_PANEL_CATALOG.find((p) => p.id === preferredPanelId) ??
    SWING_PANEL_CATALOG[0];

  const panelNoctW =
    panelOption.noctPowerW ??
    Math.round(panelOption.powerW * PROJECT_METADATA.systemEfficiency);
  const panelNoctKw = panelNoctW / 1000;
  const effectiveHsp = Math.max(3.0, hspCubagua);
  const dailyGenPerPanel = panelNoctKw * effectiveHsp;

  const rawPanelsNeeded =
    sizing.totalDailyKwh > 0
      ? Math.ceil((sizing.totalDailyKwh * 1.15) / dailyGenPerPanel)
      : 6;
  // Bus 48V (MPPT 150 V / 100 A: hasta 3 en serie × 6 arreglos = 18 paneles -> simetría 3S × Np)
  const seriesCount = 3;
  const parallelStrings = Math.max(2, Math.ceil(rawPanelsNeeded / seriesCount));
  const panelCount = seriesCount * parallelStrings;
  const estimatedPvKwp = Number(((panelCount * panelOption.powerW) / 1000).toFixed(2));
  const estimatedDailyGenKwh = Number(
    (((panelCount * panelNoctW) / 1000) * effectiveHsp).toFixed(2),
  );

  // Inversor según demanda pico / 0,7 (3,495 / 0,7 = 4,99 kW req. -> 5 kW)
  let inv = SWING_INVERTER_CATALOG[2]; // SPI 5 kW por defecto
  if (sizing.totalNominalW <= 1050 && sizing.totalPeakW <= 3000) {
    inv = SWING_INVERTER_CATALOG[0]; // SPI 1.5 kW
  } else if (sizing.totalNominalW <= 1300 && sizing.totalPeakW <= 3200) {
    inv = SWING_INVERTER_CATALOG[1]; // SPI 3 kW
  } else if (sizing.totalNominalW <= 4990 && sizing.totalPeakW <= 15000) {
    inv = SWING_INVERTER_CATALOG[2]; // SPI 5 kW
  } else if (sizing.totalNominalW <= 9900 && sizing.totalPeakW <= 30000) {
    inv = SWING_INVERTER_CATALOG[3]; // 2x SPI 5 kW
  } else {
    inv = SWING_INVERTER_CATALOG[4]; // SP 12 kW
  }

  // Banco LiFePO4 48 V / 200 Ah modular (9,60 kWh por unidad · 7,68 kWh útiles @ 80% DoD -> 36 h respaldo)
  const backupHoursTarget = PROJECT_METADATA.backupHoursTarget;
  const requiredNominalKwh = (sizing.totalDailyKwh * (backupHoursTarget / 24)) / 0.8;
  const bat = SWING_BATTERY_CATALOG[0]; // 48 V / 200 Ah
  const batteryCount = Math.max(
    1,
    Math.ceil(requiredNominalKwh / 9.6),
  );

  const batteryNominalKwh = (batteryCount * bat.unitVoltageV * bat.unitAh) / 1000;
  const usableBatteryKwh = Number((batteryNominalKwh * 0.8).toFixed(2));
  const autonomyDays =
    sizing.totalDailyKwh > 0
      ? Number((usableBatteryKwh / sizing.totalDailyKwh).toFixed(2))
      : 1.5;

  // MPPT interno 100 A / 150 Vcs
  const mpptSafetyAmps = ((panelCount * panelNoctW) / 48) * 1.25;
  let mppt = SWING_MPPT_CATALOG[2]; // 100 A
  if (mpptSafetyAmps <= 55) {
    mppt = SWING_MPPT_CATALOG[2]; // Mantiene 100 A / 150 Vcs integrado (18 paneles máx.)
  } else if (mpptSafetyAmps <= 95) {
    mppt = SWING_MPPT_CATALOG[2]; // 100 A
  } else if (mpptSafetyAmps <= 190) {
    mppt = SWING_MPPT_CATALOG[3]; // 2x 100 A
  } else {
    mppt = SWING_MPPT_CATALOG[4]; // 3x 100 A
  }

  const suggestedWiring =
    parallelStrings >= 4
      ? 'H1Z2Z2-K 10 mm² PV + AWG 4/0 batería + MCCB 250 A'
      : 'H1Z2Z2-K 6 mm² PV + AWG 2/0 batería + MCCB 125 A';
  const estimatedPergolaM2 = Number((panelCount * 3.11).toFixed(1));

  const estimatedSwingCoreUsd =
    panelCount * panelOption.unitPriceUsd +
    inv.priceUsd +
    batteryCount * bat.unitPriceUsd +
    mppt.priceUsd;

  const rationale = `Para ${sizing.totalDailyKwh.toFixed(2).replace('.', ',')} kWh/día (${sizing.totalNominalW.toLocaleString('es-VE')} W nom. · ${sizing.totalPeakW.toLocaleString('es-VE')} W pico ×4) con ${effectiveHsp.toFixed(1).replace('.', ',')} HSP y ${backupHoursTarget} h de respaldo se recomiendan ${panelCount} paneles de ${panelOption.powerW} W STC (${panelNoctW} W NOCT), ${inv.label}, ${batteryCount}× batería 48 V / ${bat.unitAh} Ah (${batteryNominalKwh.toFixed(2).replace('.', ',')} kWh) y MPPT ${mppt.maxAmps} A / 150 V.`;

  return {
    panelId: panelOption.id,
    panelLabel: panelOption.label,
    panelCount,
    seriesCount,
    parallelStrings,
    panelUnitPriceUsd: panelOption.unitPriceUsd,
    inverterId: inv.id,
    inverterModel: inv.label,
    inverterNominalW: inv.nominalW,
    inverterSurgeW: inv.surgeW,
    inverterUnitPriceUsd: inv.priceUsd,
    batteryId: bat.id,
    batteryModel: bat.label,
    batteryCount,
    batteryUnitAh: bat.unitAh,
    batteryUnitPriceUsd: bat.unitPriceUsd,
    mpptId: mppt.id,
    mpptModel: mppt.label,
    mpptMaxAmps: mppt.maxAmps,
    mpptUnitPriceUsd: mppt.priceUsd,
    estimatedPvKwp,
    estimatedDailyGenKwh,
    usableBatteryKwh,
    autonomyDays,
    suggestedWiring,
    estimatedPergolaM2,
    estimatedSwingCoreUsd,
    rationale,
  };
}

export type GeneratorFuelType = 'gasoline' | 'diesel';

export interface EnvironmentalImpactSummary {
  fuelType: GeneratorFuelType;
  fuelLabel: string;
  litersPerKwh: number;
  co2KgPerLiter: number;
  margaritaPricePerLiterUsd: number;
  horizonYears: number;
  annualDemandKwh: number;
  annualPvGenKwh: number;
  fuelLitersAvoided: number;
  fuelGallonsAvoided: number;
  jerrycans20LAvoided: number;
  carTanks50LAvoided: number;
  co2KgAvoided: number;
  co2TonsAvoided: number;
  carKmEquivalent: number;
  margaritaLapsEquivalent: number;
  caracasValenciaTripsEquivalent: number;
  earthLapsEquivalent: number;
  adultTreesEquivalent: number;
}

export function calculateEnvironmentalImpact(
  dailyDemandKwh: number,
  dailyPvGenKwh: number,
  horizonYears: number = 1,
  fuelType: GeneratorFuelType = 'gasoline',
): EnvironmentalImpactSummary {
  const f = ENVIRONMENTAL_FACTORS;
  const years = Math.max(1, horizonYears);
  const annualDemandKwh = Math.max(0, dailyDemandKwh) * 365;
  const annualPvGenKwh = Math.max(0, dailyPvGenKwh) * 365;
  const totalDisplacedKwh = annualDemandKwh * years;

  const isGasoline = fuelType === 'gasoline';
  const litersPerKwh = isGasoline
    ? f.gasolineGensetLitersPerKwh
    : f.dieselGensetLitersPerKwh;
  const co2KgPerLiter = isGasoline
    ? f.co2KgPerGasolineLiter
    : f.co2KgPerDieselLiter;
  const margaritaPricePerLiterUsd = isGasoline
    ? f.margaritaGasolineUsdPerLiter
    : f.margaritaDieselUsdPerLiter;

  const fuelLitersAvoided = totalDisplacedKwh * litersPerKwh;
  const fuelGallonsAvoided = fuelLitersAvoided / 3.78541;
  const jerrycans20LAvoided = fuelLitersAvoided / f.jerrycanLiters;
  const carTanks50LAvoided = fuelLitersAvoided / f.carTankLiters;

  const co2KgAvoided = fuelLitersAvoided * co2KgPerLiter;
  const co2TonsAvoided = co2KgAvoided / 1000;

  const carKmEquivalent = co2KgAvoided / f.carCo2KgPerKm;
  const margaritaLapsEquivalent = carKmEquivalent / f.margaritaPerimeterKm;
  const caracasValenciaTripsEquivalent =
    carKmEquivalent / f.caracasValenciaRoundTripKm;
  const earthLapsEquivalent = carKmEquivalent / f.earthCircumferenceKm;
  const adultTreesEquivalent = co2KgAvoided / f.treeCo2KgPerYear;

  return {
    fuelType,
    fuelLabel: isGasoline ? 'Gasolina (Margarita)' : 'Diésel (Margarita)',
    litersPerKwh,
    co2KgPerLiter,
    margaritaPricePerLiterUsd,
    horizonYears: years,
    annualDemandKwh,
    annualPvGenKwh,
    fuelLitersAvoided,
    fuelGallonsAvoided,
    jerrycans20LAvoided,
    carTanks50LAvoided,
    co2KgAvoided,
    co2TonsAvoided,
    carKmEquivalent,
    margaritaLapsEquivalent,
    caracasValenciaTripsEquivalent,
    earthLapsEquivalent,
    adultTreesEquivalent,
  };
}

export interface EconomicRoiSummary {
  fuelType: GeneratorFuelType;
  capexUsd: number;
  annualFuelLiters: number;
  annualPumpFuelUsd: number;
  annualBoatFreightUsd: number;
  annualGensetMaintUsd: number;
  annualFuelTotalSavedUsd: number;
  annualSolarOpexUsd: number;
  annualKappaphycusGainUsd: number;
  annualNetBenefitUsd: number;
  paybackYearsConservative: number;
  paybackYearsBusiness: number;
  roi10YearsPct: number;
  netBenefit10YearsUsd: number;
  lcoe10YearUsdPerKwh: number;
  gensetCostPerKwh: number;
  yearlyCashflow: Array<{
    year: number;
    cumulativeFuelCostUsd: number;
    cumulativeSolarCostUsd: number;
    cumulativeNetGainUsd: number;
  }>;
}

export function calculateEconomicRoi(
  capexUsd: number,
  dailyDemandKwh: number,
  fuelType: GeneratorFuelType = 'gasoline',
  monthlyKappaphycusGainUsd: number = 0,
): EconomicRoiSummary {
  const f = ENVIRONMENTAL_FACTORS;
  const annualDemandKwh = Math.max(1, dailyDemandKwh * 365);
  const isGasoline = fuelType === 'gasoline';

  const litersPerKwh = isGasoline
    ? f.gasolineGensetLitersPerKwh
    : f.dieselGensetLitersPerKwh;
  const pricePerLiter = isGasoline
    ? f.margaritaGasolineUsdPerLiter
    : f.margaritaDieselUsdPerLiter;
  const maintPerMonth = isGasoline
    ? f.gasolineMaintenanceUsdPerMonth
    : f.dieselMaintenanceUsdPerMonth;

  const annualFuelLiters = Math.round(annualDemandKwh * litersPerKwh);
  const annualPumpFuelUsd = Math.round(annualFuelLiters * pricePerLiter);
  const annualBoatFreightUsd = Math.round(f.boatFuelFreightUsdPerMonth * 12);
  const annualGensetMaintUsd = Math.round(maintPerMonth * 12);
  const annualFuelTotalSavedUsd =
    annualPumpFuelUsd + annualBoatFreightUsd + annualGensetMaintUsd;

  const annualSolarOpexUsd = f.annualSolarMaintenanceUsd;
  const annualKappaphycusGainUsd = Math.max(0, monthlyKappaphycusGainUsd) * 12;

  const annualConservativeNet = Math.max(
    1,
    annualFuelTotalSavedUsd - annualSolarOpexUsd,
  );
  const annualNetBenefitUsd = annualConservativeNet + annualKappaphycusGainUsd;

  const paybackYearsConservative = capexUsd / annualConservativeNet;
  const paybackYearsBusiness = capexUsd / Math.max(1, annualNetBenefitUsd);

  const netBenefit10YearsUsd = Math.round(annualNetBenefitUsd * 10 - capexUsd);
  const roi10YearsPct =
    capexUsd > 0 ? (netBenefit10YearsUsd / capexUsd) * 100 : 0;

  const lcoe10YearUsdPerKwh =
    (capexUsd + annualSolarOpexUsd * 10) / (annualDemandKwh * 10);
  const gensetCostPerKwh = annualFuelTotalSavedUsd / annualDemandKwh;

  const yearlyCashflow = Array.from({ length: 11 }, (_, year) => {
    const cumulativeFuelCostUsd = Math.round(annualFuelTotalSavedUsd * year);
    const cumulativeSolarCostUsd = Math.round(
      capexUsd + annualSolarOpexUsd * year,
    );
    const cumulativeNetGainUsd = Math.round(
      annualNetBenefitUsd * year - capexUsd,
    );
    return {
      year,
      cumulativeFuelCostUsd,
      cumulativeSolarCostUsd,
      cumulativeNetGainUsd,
    };
  });

  return {
    fuelType,
    capexUsd,
    annualFuelLiters,
    annualPumpFuelUsd,
    annualBoatFreightUsd,
    annualGensetMaintUsd,
    annualFuelTotalSavedUsd,
    annualSolarOpexUsd,
    annualKappaphycusGainUsd,
    annualNetBenefitUsd,
    paybackYearsConservative,
    paybackYearsBusiness,
    roi10YearsPct,
    netBenefit10YearsUsd,
    lcoe10YearUsdPerKwh,
    gensetCostPerKwh,
    yearlyCashflow,
  };
}

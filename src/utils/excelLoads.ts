import * as XLSX from 'xlsx';
import { PHASES_META } from '../data/cubawattsBaseline';
import {
  CircuitId,
  EquipmentRecommendation,
  LoadItem,
  OperationalPhaseId,
  SizingSummary,
  SwingEquipmentSpec,
} from '../types/solar';

function getPhaseForCircuit(circuitId: CircuitId): OperationalPhaseId {
  if (circuitId === 'C1') return 'F2';
  if (circuitId === 'C2') return 'F3';
  return 'F1';
}

function inferCircuitFromText(rawCircuit: string, name: string): CircuitId {
  const c = rawCircuit.toUpperCase();
  if (c.includes('C1')) return 'C1';
  if (c.includes('C2')) return 'C2';
  if (c.includes('C3')) return 'C3';
  if (c.includes('C4')) return 'C4';

  const lower = name.toLowerCase();
  if (
    lower.includes('nevera') ||
    lower.includes('refrig') ||
    lower.includes('congelador')
  ) {
    return 'C1';
  }
  if (
    lower.includes('bomba') ||
    lower.includes('hidroneum') ||
    lower.includes('trasvase') ||
    lower.includes('motor')
  ) {
    return 'C2';
  }
  if (
    lower.includes('led') ||
    lower.includes('ilumin') ||
    lower.includes('luz') ||
    lower.includes('lámpara') ||
    lower.includes('lampara') ||
    lower.includes('foco')
  ) {
    return 'C3';
  }
  return 'C4';
}

export function exportLoadsToExcel(
  loads: LoadItem[],
  sizing: SizingSummary,
  equipment: SwingEquipmentSpec,
  recommendation: EquipmentRecommendation,
  hspCubagua: number,
  supplyDayMode: boolean,
) {
  // Hoja 1: Cuadro de Carga de Energía (compatible para re-importación directa)
  const loadRows = loads.map((item) => {
    const pid = getPhaseForCircuit(item.circuitId);
    const df = item.demandFactor ?? 1;
    const v = item.voltageAc ?? 120;
    const partialW = item.quantity * item.unitPowerW;
    const effectiveNominalW = (item.enabled ? partialW : 0) * df;
    const currentAc = item.isPhantom ? 'N/A' : Number((effectiveNominalW / v).toFixed(2));
    const demMaxW = item.isPhantom
      ? effectiveNominalW
      : Math.round(effectiveNominalW * item.surgeFactor);
    const effectiveH =
      supplyDayMode && item.id === 'estacion-usb-10'
        ? Math.min(12, item.hoursPerDay + 2)
        : item.hoursPerDay;
    const energyKwh = Number(((effectiveNominalW * effectiveH) / 1000).toFixed(3));

    return {
      Activo: item.enabled ? 'SI' : 'NO',
      Rama: item.circuitId,
      Circuito: PHASES_META[pid].code,
      Cantidad: item.quantity,
      Descripcion: item.name,
      'Pot. Inst (W)': item.unitPowerW,
      'Pot. Inst Parcial (W)': item.enabled ? partialW : 0,
      'Factor Demanda': df,
      'Voltaje V (AC)': item.isPhantom ? 48 : v,
      'Corriente I (AC)': currentAc,
      'Factor Arranque': item.surgeFactor,
      'Dem. Max (W)': demMaxW,
      'No. Horas Util': effectiveH,
      'Energia (kWh/dia)': energyKwh,
      Notas: item.notes ?? '',
    };
  });

  // Agregar filas resumen al pie
  loadRows.push({
    Activo: '',
    Rama: '' as CircuitId,
    Circuito: '',
    Cantidad: 0,
    Descripcion: 'SUMA RESULTANTE DE ENERGIA DIARIA A DIMENSIONAR (kWh/dia)',
    'Pot. Inst (W)': 0,
    'Pot. Inst Parcial (W)': sizing.totalNominalW,
    'Factor Demanda': 1,
    'Voltaje V (AC)': 120,
    'Corriente I (AC)': Number((sizing.totalNominalW / 120).toFixed(2)),
    'Factor Arranque': 1,
    'Dem. Max (W)': sizing.totalPeakW,
    'No. Horas Util': 24,
    'Energia (kWh/dia)': Number(sizing.totalDailyKwh.toFixed(3)),
    Notas: `HSP Cubagua: ${hspCubagua.toFixed(1)} h/dia · Nominal: ${(sizing.totalNominalW / 1000).toFixed(2)} kW · Pico: ${(sizing.totalPeakW / 1000).toFixed(2)} kW`,
  });

  const wsLoads = XLSX.utils.json_to_sheet(loadRows);
  wsLoads['!cols'] = [
    { wch: 8 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 36 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 44 },
  ];

  // Hoja 2: Equipos Sugeridos y Configurados (Swing Energy 2026)
  const equipRows = [
    {
      Componente: 'Paneles Solares (Arreglo PV)',
      'Sugerencia Automatica': `${recommendation.panelCount} x ${recommendation.panelLabel} (${recommendation.seriesCount}S${recommendation.parallelStrings}P)`,
      'Configuracion Activa Usuario': `${equipment.panelCount} x ${equipment.selectedPanelId} (${equipment.seriesCount}S${equipment.parallelStrings}P)`,
      'Potencia / Capacidad': `${sizing.pvArrayKwp.toFixed(2)} kWp · ${sizing.pvDailyGenerationKwh.toFixed(2)} kWh/dia`,
      'Subtotal Estimado USD': recommendation.panelCount * recommendation.panelUnitPriceUsd,
    },
    {
      Componente: 'Inversor Off-Grid 120V AC',
      'Sugerencia Automatica': recommendation.inverterModel,
      'Configuracion Activa Usuario': equipment.inverterModel,
      'Potencia / Capacidad': `${equipment.inverterNominalW} W nom. / ${equipment.inverterSurgeW} W pico`,
      'Subtotal Estimado USD': equipment.inverterUnitPriceUsd ?? recommendation.inverterUnitPriceUsd,
    },
    {
      Componente: 'Banco de Baterias LiFePO4 (48V)',
      'Sugerencia Automatica': `${recommendation.batteryCount} x ${recommendation.batteryModel}`,
      'Configuracion Activa Usuario': `${equipment.batteryCount} x ${equipment.batteryModel}`,
      'Potencia / Capacidad': `${sizing.batteryUsableKwh.toFixed(2)} kWh utiles (${sizing.autonomyDays.toFixed(2)} dias)`,
      'Subtotal Estimado USD':
        equipment.batteryCount * (equipment.batteryUnitPriceUsd ?? recommendation.batteryUnitPriceUsd),
    },
    {
      Componente: 'Controlador Solar MPPT',
      'Sugerencia Automatica': recommendation.mpptModel,
      'Configuracion Activa Usuario': equipment.mpptModel,
      'Potencia / Capacidad': `${equipment.mpptMaxAmps} A max · Diseno ${sizing.mpptSafetyAmps.toFixed(1)} A`,
      'Subtotal Estimado USD': equipment.mpptUnitPriceUsd ?? recommendation.mpptUnitPriceUsd,
    },
    {
      Componente: 'Cableado, IP65 y Techo Renovado Galvalume',
      'Sugerencia Automatica': `${recommendation.suggestedWiring} · Cubierta ${recommendation.estimatedPergolaM2} m2`,
      'Configuracion Activa Usuario': `${equipment.dcCableSpec} · ${equipment.fastenerSpec}`,
      'Potencia / Capacidad': 'COVENIN 200 · AISI 316 · Cero concreto',
      'Subtotal Estimado USD': 2245,
    },
  ];
  const wsEquip = XLSX.utils.json_to_sheet(equipRows);
  wsEquip['!cols'] = [
    { wch: 30 },
    { wch: 46 },
    { wch: 46 },
    { wch: 34 },
    { wch: 22 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsLoads, 'Cuadro de Cargas');
  XLSX.utils.book_append_sheet(wb, wsEquip, 'Equipos Sugeridos');

  XLSX.writeFile(wb, 'Solar_Cubawatts_Cuadro_Cargas.xlsx');
}

function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseFlexibleNumber(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^\d.,-]/g, '').replace(',', '.');
    const n = parseFloat(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export async function importLoadsFromExcel(file: File): Promise<LoadItem[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((s) => normalizeHeader(s).includes('carga')) ??
    wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }

  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

  // Buscar fila de encabezado (permite que el Excel tenga filas de título arriba)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    const normalizedCells = rows[i].map(normalizeHeader);
    const hasName = normalizedCells.some(
      (c) =>
        c.includes('descripcion') ||
        c.includes('equipo') ||
        c.includes('carga') ||
        c.includes('nombre'),
    );
    const hasPower = normalizedCells.some(
      (c) => c.includes('pot') || c.includes('watt') || c === 'w',
    );
    if (hasName && hasPower) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      'No se encontraron columnas válidas (ej. Descripción y Pot. Inst (W)). Exporta primero la plantilla Excel para ver el formato.',
    );
  }

  const headers = rows[headerIdx].map(normalizeHeader);
  const findCol = (matchers: string[]): number =>
    headers.findIndex((h) => matchers.some((m) => h.includes(m)));

  const colEnabled = findCol(['activo', 'estado', 'habilit']);
  const colCircuit = findCol(['rama', 'circuito', 'cto']);
  const colQty = findCol(['cant']);
  const colName = findCol(['descripcion', 'equipo', 'nombre', 'carga']);
  const colPower = findCol(['potinstw', 'potenciau', 'potinst', 'potencia', 'watt']);
  const colDemand = findCol(['factordemanda', 'demanda', 'fd']);
  const colVoltage = findCol(['voltaje', 'tension', 'volt']);
  const colSurge = findCol(['factorarranque', 'factorpico', 'arranque', 'surge']);
  const colHours = findCol(['horas', 'hora']);
  const colNotes = findCol(['nota', 'obs']);

  const parsedLoads: LoadItem[] = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const rawName = colName >= 0 ? String(row[colName] ?? '').trim() : '';
    if (!rawName) continue;

    const lowerName = rawName.toLowerCase();
    // Ignorar filas de totales o notas al pie del Excel
    if (
      lowerName.startsWith('suma resultante') ||
      lowerName.startsWith('potencia consumida') ||
      lowerName.startsWith('total') ||
      lowerName.startsWith('obs:')
    ) {
      continue;
    }

    const rawPower = colPower >= 0 ? parseFlexibleNumber(row[colPower], 0) : 0;
    if (rawPower <= 0) continue;

    const rawQty = colQty >= 0 ? Math.max(1, Math.round(parseFlexibleNumber(row[colQty], 1))) : 1;
    const rawDemand =
      colDemand >= 0
        ? Math.min(1.5, Math.max(0.1, parseFlexibleNumber(row[colDemand], 1)))
        : 1;
    const rawVoltage =
      colVoltage >= 0 ? Math.max(12, parseFlexibleNumber(row[colVoltage], 120)) : 120;
    const rawHours =
      colHours >= 0
        ? Math.min(24, Math.max(0.5, parseFlexibleNumber(row[colHours], 4)))
        : 4;

    const rawCircuit = colCircuit >= 0 ? String(row[colCircuit] ?? '') : '';
    const circuitId = inferCircuitFromText(rawCircuit, rawName);

    const isPhantom =
      lowerName.includes('fantasma') ||
      lowerName.includes('vacio') ||
      lowerName.includes('vacío') ||
      lowerName.includes('standby');

    let surgeFactor =
      colSurge >= 0 ? Math.max(1, Math.round(parseFlexibleNumber(row[colSurge], 1))) : 1;
    if (colSurge < 0) {
      if (
        lowerName.includes('nevera') ||
        lowerName.includes('bomba') ||
        lowerName.includes('motor') ||
        lowerName.includes('compresor') ||
        lowerName.includes('ventilador') ||
        lowerName.includes('aire')
      ) {
        surgeFactor = 4;
      }
    }

    let enabled = true;
    if (colEnabled >= 0) {
      const flag = String(row[colEnabled] ?? '').trim().toLowerCase();
      if (flag === 'no' || flag === '0' || flag === 'false') {
        enabled = false;
      }
    }

    const notes = colNotes >= 0 ? String(row[colNotes] ?? '').trim() : '';

    parsedLoads.push({
      id: `excel-${Date.now()}-${r}`,
      circuitId,
      name: rawName,
      quantity: isPhantom ? 1 : rawQty,
      unitPowerW: Math.round(rawPower),
      demandFactor: Number(rawDemand.toFixed(2)),
      voltageAc: isPhantom ? 48 : Math.round(rawVoltage),
      surgeFactor: isPhantom ? 1 : surgeFactor,
      hoursPerDay: Number(rawHours.toFixed(1)),
      enabled,
      isPhantom,
      notes: notes || 'Importado desde hoja de cálculo Excel.',
    });
  }

  if (parsedLoads.length === 0) {
    throw new Error(
      'No se encontraron filas de carga con potencia válida (> 0 W) en la hoja de cálculo.',
    );
  }

  return parsedLoads;
}

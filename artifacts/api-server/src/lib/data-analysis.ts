export interface ColumnInfoResult {
  name: string;
  dataType: string;
  missingCount: number;
  uniqueCount: number;
  sampleValues: string[];
}

export interface SummaryStatsResult {
  [column: string]: {
    mean?: number;
    median?: number;
    std?: number;
    min?: number;
    max?: number;
    count: number;
  };
}

export interface DistributionResult {
  [column: string]: { bin: string; count: number }[];
}

export interface CorrelationResult {
  columns: string[];
  matrix: number[][];
}

export interface AnomalyResult {
  column: string;
  rowIndex: number;
  value: number;
  score: number;
  description: string;
}

export function parseCSV(raw: string): Record<string, string>[] {
  const lines = raw.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = parseCSVLine(lines[0]);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? "";
    }
    rows.push(row);
  }
  return rows;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

function isNumeric(value: string): boolean {
  if (value === "" || value == null) return false;
  return !isNaN(Number(value)) && isFinite(Number(value));
}

function getColumnType(values: string[]): string {
  const nonEmpty = values.filter((v) => v !== "" && v != null);
  if (nonEmpty.length === 0) return "unknown";
  const numericCount = nonEmpty.filter(isNumeric).length;
  if (numericCount / nonEmpty.length > 0.8) return "numeric";
  const datePattern = /^\d{4}-\d{2}-\d{2}/;
  const dateCount = nonEmpty.filter((v) => datePattern.test(v)).length;
  if (dateCount / nonEmpty.length > 0.8) return "datetime";
  return "categorical";
}

export function analyzeColumns(
  data: Record<string, string>[],
): ColumnInfoResult[] {
  if (data.length === 0) return [];
  const columns = Object.keys(data[0]);
  return columns.map((col) => {
    const values = data.map((row) => row[col] ?? "");
    const missingCount = values.filter(
      (v) => v === "" || v == null || v === "null" || v === "NA" || v === "N/A",
    ).length;
    const uniqueValues = new Set(values.filter((v) => v !== ""));
    return {
      name: col,
      dataType: getColumnType(values),
      missingCount,
      uniqueCount: uniqueValues.size,
      sampleValues: Array.from(uniqueValues).slice(0, 5),
    };
  });
}

export function computeSummaryStats(
  data: Record<string, string>[],
  columnInfo: ColumnInfoResult[],
): SummaryStatsResult {
  const stats: SummaryStatsResult = {};
  const numericCols = columnInfo.filter((c) => c.dataType === "numeric");
  for (const col of numericCols) {
    const values = data
      .map((row) => Number(row[col.name]))
      .filter((v) => !isNaN(v));
    if (values.length === 0) {
      stats[col.name] = { count: 0 };
      continue;
    }
    values.sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    const median =
      values.length % 2 === 0
        ? (values[values.length / 2 - 1] + values[values.length / 2]) / 2
        : values[Math.floor(values.length / 2)];
    const variance =
      values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
    const std = Math.sqrt(variance);
    stats[col.name] = {
      mean: Math.round(mean * 100) / 100,
      median: Math.round(median * 100) / 100,
      std: Math.round(std * 100) / 100,
      min: values[0],
      max: values[values.length - 1],
      count: values.length,
    };
  }
  return stats;
}

export function computeDistributions(
  data: Record<string, string>[],
  columnInfo: ColumnInfoResult[],
): DistributionResult {
  const result: DistributionResult = {};
  const numericCols = columnInfo.filter((c) => c.dataType === "numeric");
  for (const col of numericCols) {
    const values = data
      .map((row) => Number(row[col.name]))
      .filter((v) => !isNaN(v));
    if (values.length === 0) continue;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const binCount = Math.min(10, Math.ceil(Math.sqrt(values.length)));
    const binWidth = (max - min) / binCount || 1;
    const bins: { bin: string; count: number }[] = [];
    for (let i = 0; i < binCount; i++) {
      const low = min + i * binWidth;
      const high = min + (i + 1) * binWidth;
      const count = values.filter(
        (v) => v >= low && (i === binCount - 1 ? v <= high : v < high),
      ).length;
      bins.push({
        bin: `${Math.round(low * 10) / 10}-${Math.round(high * 10) / 10}`,
        count,
      });
    }
    result[col.name] = bins;
  }
  return result;
}

export function computeCorrelations(
  data: Record<string, string>[],
  columnInfo: ColumnInfoResult[],
): CorrelationResult {
  const numericCols = columnInfo
    .filter((c) => c.dataType === "numeric")
    .slice(0, 10);
  const columns = numericCols.map((c) => c.name);
  const colValues: number[][] = columns.map((col) =>
    data.map((row) => Number(row[col]) || 0),
  );
  const matrix: number[][] = [];
  for (let i = 0; i < columns.length; i++) {
    const row: number[] = [];
    for (let j = 0; j < columns.length; j++) {
      if (i === j) {
        row.push(1);
      } else {
        row.push(pearsonCorrelation(colValues[i], colValues[j]));
      }
    }
    matrix.push(row);
  }
  return { columns, matrix };
}

function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n === 0) return 0;
  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumX2 = 0,
    sumY2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
    sumXY += x[i] * y[i];
    sumX2 += x[i] * x[i];
    sumY2 += y[i] * y[i];
  }
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt(
    (n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY),
  );
  if (den === 0) return 0;
  return Math.round((num / den) * 100) / 100;
}

export function detectAnomalies(
  data: Record<string, string>[],
  columnInfo: ColumnInfoResult[],
): AnomalyResult[] {
  const anomalies: AnomalyResult[] = [];
  const numericCols = columnInfo.filter((c) => c.dataType === "numeric");
  for (const col of numericCols) {
    const values = data
      .map((row, idx) => ({ value: Number(row[col.name]), idx }))
      .filter((v) => !isNaN(v.value));
    if (values.length < 4) continue;
    const nums = values.map((v) => v.value);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const std = Math.sqrt(
      nums.reduce((a, v) => a + (v - mean) ** 2, 0) / nums.length,
    );
    if (std === 0) continue;
    for (const v of values) {
      const zScore = Math.abs((v.value - mean) / std);
      if (zScore > 2.5) {
        anomalies.push({
          column: col.name,
          rowIndex: v.idx,
          value: Math.round(v.value * 100) / 100,
          score: Math.round(zScore * 100) / 100,
          description: `Unusual value ${v.value} in column "${col.name}" (z-score: ${Math.round(zScore * 100) / 100})`,
        });
      }
    }
  }
  return anomalies.slice(0, 50);
}

export function cleanData(data: Record<string, string>[]): {
  cleaned: Record<string, string>[];
  duplicatesRemoved: number;
  missingValuesFilled: number;
  columnsAffected: string[];
} {
  if (data.length === 0)
    return {
      cleaned: [],
      duplicatesRemoved: 0,
      missingValuesFilled: 0,
      columnsAffected: [],
    };
  const seen = new Set<string>();
  const unique: Record<string, string>[] = [];
  for (const row of data) {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ ...row });
    }
  }
  const duplicatesRemoved = data.length - unique.length;
  let missingValuesFilled = 0;
  const columnsAffected: string[] = [];
  const columns = Object.keys(data[0]);
  for (const col of columns) {
    const values = unique.map((r) => r[col]);
    const missing = values.filter(
      (v) => v === "" || v == null || v === "null" || v === "NA" || v === "N/A",
    );
    if (missing.length === 0) continue;
    columnsAffected.push(col);
    const nonEmpty = values.filter(
      (v) =>
        v !== "" && v != null && v !== "null" && v !== "NA" && v !== "N/A",
    );
    if (nonEmpty.length === 0) continue;
    const numericVals = nonEmpty.filter(isNumeric);
    let fillValue: string;
    if (numericVals.length / nonEmpty.length > 0.8) {
      const nums = numericVals.map(Number);
      const median =
        nums.sort((a, b) => a - b)[Math.floor(nums.length / 2)].toString();
      fillValue = median;
    } else {
      const freq: Record<string, number> = {};
      for (const v of nonEmpty) {
        freq[v] = (freq[v] || 0) + 1;
      }
      fillValue = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
    }
    for (const row of unique) {
      if (
        row[col] === "" ||
        row[col] == null ||
        row[col] === "null" ||
        row[col] === "NA" ||
        row[col] === "N/A"
      ) {
        row[col] = fillValue;
        missingValuesFilled++;
      }
    }
  }
  return { cleaned: unique, duplicatesRemoved, missingValuesFilled, columnsAffected };
}

export function dataToCSV(data: Record<string, string>[]): string {
  if (data.length === 0) return "";
  const headers = Object.keys(data[0]);
  const lines = [headers.join(",")];
  for (const row of data) {
    const values = headers.map((h) => {
      const v = row[h] ?? "";
      return v.includes(",") || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;
    });
    lines.push(values.join(","));
  }
  return lines.join("\n");
}

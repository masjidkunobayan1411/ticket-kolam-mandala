export type ExcelCellValue = string | number | null | undefined;

export interface ExcelColumnSpec {
  header: string;
  group?: string;
  kind?: "text" | "code" | "date" | "integer" | "currency";
  summarize?: boolean;
}

export interface ExcelSummaryMetric {
  label: string;
  value: number;
  kind: "currency" | "integer";
}

export interface ExcelVisitorBreakdown {
  local: {
    adult_count: number;
    child_count: number;
    total_count: number;
    adult_revenue: number;
    child_revenue: number;
    total_revenue: number;
  };
  general: {
    adult_count: number;
    child_count: number;
    total_count: number;
    adult_revenue: number;
    child_revenue: number;
    total_revenue: number;
  };
  total_visitors: number;
  total_revenue: number;
}

export interface ExcelReportPayload {
  filename: string;
  sheetName: string;
  title: string;
  subtitle: string;
  summaryMetrics?: ExcelSummaryMetric[];
  visitorBreakdown?: ExcelVisitorBreakdown;
  columns: ExcelColumnSpec[];
  rows: ExcelCellValue[][];
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(raw: unknown): string {
  const clean = String(raw ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  return clean
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetText(raw: unknown): string {
  const str = String(raw ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, " ").trim();
  return (cleaned || "Laporan").slice(0, 31);
}

function colIndexToLetter(index0: number): string {
  let n = index0 + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function cellRef(row1: number, col0: number): string {
  return `${colIndexToLetter(col0)}${row1}`;
}

function inlineTextCell(ref: string, styleIdx: number, value: string): string {
  return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${escapeXml(sanitizeSheetText(value))}</t></is></c>`;
}

function numberCell(ref: string, styleIdx: number, value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `<c r="${ref}" t="n" s="${styleIdx}"><v>${safe}</v></c>`;
}

function buildStylesXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<numFmts count="2">',
    '<numFmt numFmtId="164" formatCode="#,##0"/>',
    '<numFmt numFmtId="165" formatCode="&quot;Rp &quot;#,##0"/>',
    "</numFmts>",
    '<fonts count="5">',
    '<font><sz val="10"/><color rgb="FF162633"/><name val="Calibri"/></font>',
    '<font><b/><sz val="14"/><color rgb="FF0B4D70"/><name val="Calibri"/></font>',
    '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
    '<font><b/><sz val="10"/><color rgb="FF162633"/><name val="Calibri"/></font>',
    '<font><i/><sz val="9"/><color rgb="FF4B6273"/><name val="Calibri"/></font>',
    "</fonts>",
    '<fills count="5">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF0B4D70"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE8F2F8"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF4F8FB"/></patternFill></fill>',
    "</fills>",
    '<borders count="3">',
    "<border><left/><right/><top/><bottom/><diagonal/></border>",
    '<border><left style="thin"><color rgb="FFB8CFE0"/></left><right style="thin"><color rgb="FFB8CFE0"/></right><top style="thin"><color rgb="FFB8CFE0"/></top><bottom style="thin"><color rgb="FFB8CFE0"/></bottom><diagonal/></border>',
    '<border><left style="thin"><color rgb="FFB8CFE0"/></left><right style="thin"><color rgb="FFB8CFE0"/></right><top style="thin"><color rgb="FF0B4D70"/></top><bottom style="medium"><color rgb="FF0B4D70"/></bottom><diagonal/></border>',
    "</borders>",
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
    '<cellXfs count="19">',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="4" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="165" fontId="3" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="164" fontId="3" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="165" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="165" fontId="3" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="164" fontId="3" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    "</cellXfs>",
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
    "</styleSheet>",
  ].join("");
}

function buildWorksheetXml(payload: ExcelReportPayload): string {
  const totalCols = Math.max(
    payload.columns.length,
    payload.summaryMetrics?.length || 0,
    payload.visitorBreakdown ? 8 : 0,
    2
  );
  const colWidths = Array.from({ length: totalCols }, (_, cIdx) => {
    const col = payload.columns[cIdx];
    const headerLen = col ? Math.max(col.header.length, (col.group || "").length) : 14;
    const summaryLabelLen = payload.summaryMetrics?.[cIdx]?.label.length || 0;
    return Math.max(12, headerLen + 4, summaryLabelLen + 4);
  });

  const merges: string[] = [];
  const rowsXml: string[] = [];
  let rowNum = 1;

  // 1. Merged Title Row
  const titleRowCells: string[] = [inlineTextCell(cellRef(rowNum, 0), 1, payload.title)];
  for (let c = 1; c < totalCols; c++) {
    titleRowCells.push(inlineTextCell(cellRef(rowNum, c), 1, ""));
  }
  rowsXml.push(`<row r="${rowNum}" ht="28" customHeight="1">${titleRowCells.join("")}</row>`);
  merges.push(`A${rowNum}:${colIndexToLetter(totalCols - 1)}${rowNum}`);
  rowNum++;

  // 2. Merged Subtitle Row
  const subRowCells: string[] = [inlineTextCell(cellRef(rowNum, 0), 2, payload.subtitle)];
  for (let c = 1; c < totalCols; c++) {
    subRowCells.push(inlineTextCell(cellRef(rowNum, c), 2, ""));
  }
  rowsXml.push(`<row r="${rowNum}" ht="20" customHeight="1">${subRowCells.join("")}</row>`);
  merges.push(`A${rowNum}:${colIndexToLetter(totalCols - 1)}${rowNum}`);
  rowNum++;

  // 3. Summary Metrics Strip (if provided)
  if (payload.summaryMetrics && payload.summaryMetrics.length > 0) {
    rowNum++; // blank spacer row
    const labelCells = payload.summaryMetrics.map((m, idx) =>
      inlineTextCell(cellRef(rowNum, idx), 3, m.label)
    );
    rowsXml.push(`<row r="${rowNum}" ht="20" customHeight="1">${labelCells.join("")}</row>`);
    rowNum++;

    const valueCells = payload.summaryMetrics.map((m, idx) => {
      const displayLen = m.kind === "currency" ? `Rp ${m.value.toLocaleString("id-ID")}`.length + 3 : 12;
      colWidths[idx] = Math.max(colWidths[idx], displayLen);
      return numberCell(cellRef(rowNum, idx), m.kind === "currency" ? 4 : 5, m.value);
    });
    rowsXml.push(`<row r="${rowNum}" ht="22" customHeight="1">${valueCells.join("")}</row>`);
    rowNum++;
  }

  // 3b. Nested Local & Umum Visitor Breakdown Table (if provided)
  if (payload.visitorBreakdown) {
    const vb = payload.visitorBreakdown;
    rowNum++; // blank spacer row
    const bkTopRow = rowNum;
    const bkSubRow = rowNum + 1;

    colWidths[0] = Math.max(colWidths[0], 28);
    colWidths[3] = Math.max(colWidths[3], 16);
    colWidths[6] = Math.max(colWidths[6], 16);
    colWidths[7] = Math.max(colWidths[7], 20);

    const bkTopCells = [
      inlineTextCell(cellRef(bkTopRow, 0), 6, "REKAPITULASI KATEGORI"),
      inlineTextCell(cellRef(bkTopRow, 1), 6, "1. LOCAL"),
      inlineTextCell(cellRef(bkTopRow, 2), 6, ""),
      inlineTextCell(cellRef(bkTopRow, 3), 6, ""),
      inlineTextCell(cellRef(bkTopRow, 4), 6, "2. UMUM"),
      inlineTextCell(cellRef(bkTopRow, 5), 6, ""),
      inlineTextCell(cellRef(bkTopRow, 6), 6, ""),
      inlineTextCell(cellRef(bkTopRow, 7), 6, "TOTAL KESELURUHAN"),
    ];
    const bkSubCells = [
      inlineTextCell(cellRef(bkSubRow, 0), 6, ""),
      inlineTextCell(cellRef(bkSubRow, 1), 6, "Dewasa"),
      inlineTextCell(cellRef(bkSubRow, 2), 6, "Anak-Anak"),
      inlineTextCell(cellRef(bkSubRow, 3), 6, "Total Local"),
      inlineTextCell(cellRef(bkSubRow, 4), 6, "Dewasa"),
      inlineTextCell(cellRef(bkSubRow, 5), 6, "Anak-Anak"),
      inlineTextCell(cellRef(bkSubRow, 6), 6, "Total Umum"),
      inlineTextCell(cellRef(bkSubRow, 7), 6, ""),
    ];

    rowsXml.push(`<row r="${bkTopRow}" ht="23" customHeight="1">${bkTopCells.join("")}</row>`);
    rowsXml.push(`<row r="${bkSubRow}" ht="22" customHeight="1">${bkSubCells.join("")}</row>`);

    merges.push(`A${bkTopRow}:A${bkSubRow}`);
    merges.push(`B${bkTopRow}:D${bkTopRow}`);
    merges.push(`E${bkTopRow}:G${bkTopRow}`);
    merges.push(`H${bkTopRow}:H${bkSubRow}`);
    rowNum = bkSubRow + 1;

    const countCells = [
      inlineTextCell(cellRef(rowNum, 0), 3, "Jumlah Pengunjung (Orang)"),
      numberCell(cellRef(rowNum, 1), 13, vb.local.adult_count),
      numberCell(cellRef(rowNum, 2), 13, vb.local.child_count),
      numberCell(cellRef(rowNum, 3), 5, vb.local.total_count),
      numberCell(cellRef(rowNum, 4), 13, vb.general.adult_count),
      numberCell(cellRef(rowNum, 5), 13, vb.general.child_count),
      numberCell(cellRef(rowNum, 6), 5, vb.general.total_count),
      numberCell(cellRef(rowNum, 7), 17, vb.total_visitors),
    ];
    rowsXml.push(`<row r="${rowNum}" ht="21" customHeight="1">${countCells.join("")}</row>`);
    rowNum++;

    const revValues = [
      vb.local.adult_revenue,
      vb.local.child_revenue,
      vb.local.total_revenue,
      vb.general.adult_revenue,
      vb.general.child_revenue,
      vb.general.total_revenue,
      vb.total_revenue,
    ];
    revValues.forEach((val, idx) => {
      const colIdx = idx + 1;
      const len = Math.max(15, `Rp ${Math.round(val).toLocaleString("id-ID")}`.length + 5);
      colWidths[colIdx] = Math.max(colWidths[colIdx], len);
    });

    const revCells = [
      inlineTextCell(cellRef(rowNum, 0), 3, "Total Pendapatan Lunas (Rp)"),
      numberCell(cellRef(rowNum, 1), 11, vb.local.adult_revenue),
      numberCell(cellRef(rowNum, 2), 11, vb.local.child_revenue),
      numberCell(cellRef(rowNum, 3), 4, vb.local.total_revenue),
      numberCell(cellRef(rowNum, 4), 11, vb.general.adult_revenue),
      numberCell(cellRef(rowNum, 5), 11, vb.general.child_revenue),
      numberCell(cellRef(rowNum, 6), 4, vb.general.total_revenue),
      numberCell(cellRef(rowNum, 7), 16, vb.total_revenue),
    ];
    rowsXml.push(`<row r="${rowNum}" ht="22" customHeight="1">${revCells.join("")}</row>`);
    rowNum++;
  }

  rowNum++; // blank spacer before main table header

  // 4. Main Table Header (1-row standard OR 2-row merged when column groups exist)
  const hasGroupedColumns = payload.columns.some((c) => Boolean(c.group));
  let freezeSplitRow = rowNum;

  if (!hasGroupedColumns) {
    const headerCells = payload.columns.map((col, idx) =>
      inlineTextCell(cellRef(rowNum, idx), 6, col.header)
    );
    rowsXml.push(`<row r="${rowNum}" ht="26" customHeight="1">${headerCells.join("")}</row>`);
    freezeSplitRow = rowNum;
    rowNum++;
  } else {
    const topRow = rowNum;
    const subRow = rowNum + 1;
    const topCells: string[] = [];
    const subCells: string[] = [];

    let cIdx = 0;
    while (cIdx < payload.columns.length) {
      const col = payload.columns[cIdx];
      if (!col.group) {
        topCells.push(inlineTextCell(cellRef(topRow, cIdx), 6, col.header));
        subCells.push(inlineTextCell(cellRef(subRow, cIdx), 6, ""));
        const colLetter = colIndexToLetter(cIdx);
        merges.push(`${colLetter}${topRow}:${colLetter}${subRow}`);
        cIdx++;
      } else {
        const grp = col.group;
        let endIdx = cIdx;
        while (
          endIdx + 1 < payload.columns.length &&
          payload.columns[endIdx + 1].group === grp
        ) {
          endIdx++;
        }
        for (let i = cIdx; i <= endIdx; i++) {
          topCells.push(inlineTextCell(cellRef(topRow, i), 6, i === cIdx ? grp : ""));
          subCells.push(inlineTextCell(cellRef(subRow, i), 6, payload.columns[i].header));
        }
        if (endIdx > cIdx) {
          merges.push(
            `${colIndexToLetter(cIdx)}${topRow}:${colIndexToLetter(endIdx)}${topRow}`
          );
        }
        cIdx = endIdx + 1;
      }
    }

    rowsXml.push(`<row r="${topRow}" ht="24" customHeight="1">${topCells.join("")}</row>`);
    rowsXml.push(`<row r="${subRow}" ht="24" customHeight="1">${subCells.join("")}</row>`);
    freezeSplitRow = subRow;
    rowNum = subRow + 1;
  }

  // 5. Data Rows
  const sums = payload.columns.map(() => 0);

  payload.rows.forEach((row, rIdx) => {
    const zebra = rIdx % 2 === 1;
    const cellsXml: string[] = [];

    payload.columns.forEach((col, cIdx) => {
      const val = row[cIdx];
      const kind = col.kind || "text";
      const ref = cellRef(rowNum, cIdx);

      if ((kind === "currency" || kind === "integer") && typeof val === "number") {
        sums[cIdx] += val;
        const styleIdx =
          kind === "currency" ? (zebra ? 12 : 11) : zebra ? 14 : 13;
        const formattedLen =
          kind === "currency"
            ? Math.max(16, `Rp ${Math.round(val).toLocaleString("id-ID")}`.length + 6)
            : String(val).length + 5;
        colWidths[cIdx] = Math.max(colWidths[cIdx], formattedLen);
        cellsXml.push(numberCell(ref, styleIdx, val));
      } else {
        const textVal = val === null || val === undefined || val === "" ? "-" : String(val);
        colWidths[cIdx] = Math.max(colWidths[cIdx], Math.min(48, textVal.length + 5));
        const isCentered = kind === "code" || kind === "date";
        const styleIdx = isCentered ? (zebra ? 10 : 9) : zebra ? 8 : 7;
        cellsXml.push(inlineTextCell(ref, styleIdx, textVal));
      }
    });

    rowsXml.push(`<row r="${rowNum}" ht="21" customHeight="1">${cellsXml.join("")}</row>`);
    rowNum++;
  });

  // 6. Total Row (when at least one column is summarized and rows exist)
  const hasTotals = payload.rows.length > 0 && payload.columns.some((c) => c.summarize);
  if (hasTotals) {
    const totalCells = payload.columns.map((col, cIdx) => {
      const ref = cellRef(rowNum, cIdx);
      if (cIdx === 0 && !col.summarize) {
        return inlineTextCell(ref, 15, `TOTAL (${payload.rows.length} baris)`);
      }
      if (col.summarize && (col.kind === "currency" || col.kind === "integer")) {
        const sumVal = sums[cIdx];
        const formattedLen =
          col.kind === "currency"
            ? Math.max(16, `Rp ${Math.round(sumVal).toLocaleString("id-ID")}`.length + 6)
            : String(sumVal).length + 5;
        colWidths[cIdx] = Math.max(colWidths[cIdx], formattedLen);
        return numberCell(ref, col.kind === "currency" ? 16 : 17, sumVal);
      }
      return inlineTextCell(ref, 18, "");
    });
    rowsXml.push(`<row r="${rowNum}" ht="24" customHeight="1">${totalCells.join("")}</row>`);
  }

  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${Math.min(52, w)}" customWidth="1"/>`
    )
    .join("");

  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>`
      : "";

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    "<sheetViews>",
    `<sheetView workbookViewId="0"><pane ySplit="${freezeSplitRow}" topLeftCell="A${freezeSplitRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView>`,
    "</sheetViews>",
    '<sheetFormatPr defaultRowHeight="20"/>',
    `<cols>${colsXml}</cols>`,
    `<sheetData>${rowsXml.join("")}</sheetData>`,
    mergeXml,
    '<pageSetup orientation="landscape" paperSize="9"/>',
    "</worksheet>",
  ].join("");
}

function buildZipStore(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalBytes = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const part of localParts) {
    result.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    result.set(part, cursor);
    cursor += part.length;
  }
  result.set(eocd, cursor);
  return result;
}

export function buildExcelWorkbookBytes(payload: ExcelReportPayload): Uint8Array {
  const safeSheetName = sanitizeSheetName(payload.sheetName);

  const contentTypesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    "</Types>",
  ].join("");

  const rootRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
    "</Relationships>",
  ].join("");

  const workbookXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    `<sheets><sheet name="${escapeXml(safeSheetName)}" sheetId="1" r:id="rId1"/></sheets>`,
    "</workbook>",
  ].join("");

  const workbookRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>',
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    "</Relationships>",
  ].join("");

  return buildZipStore([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: rootRelsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: buildStylesXml() },
    { name: "xl/worksheets/sheet1.xml", content: buildWorksheetXml(payload) },
  ]);
}

export function downloadExcelWorkbook(payload: ExcelReportPayload): void {
  const bytes = buildExcelWorkbookBytes(payload);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", payload.filename.endsWith(".xlsx") ? payload.filename : `${payload.filename}.xlsx`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

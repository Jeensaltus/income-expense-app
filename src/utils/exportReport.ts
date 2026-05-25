import ExcelJS from 'exceljs';
import type { Transaction } from '../types';

const downloadBlob = (buffer: ArrayBuffer, filename: string) => {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer as unknown as ArrayBuffer);
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

const toBuddhistYear = (date: Date) => date.getFullYear() + 543;
const toShortYear = (date: Date) => (toBuddhistYear(date) % 100).toString();

const monthNames = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];
const shortMonthNames = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
];

const getWritableCell = (ws: ExcelJS.Worksheet, row: number, col: number) => {
  const cell = ws.getCell(row, col);
  if (!cell.isMerged) return cell;
  return cell.master ?? cell;
};

const setCellValueSafe = (ws: ExcelJS.Worksheet, row: number, col: number, value: ExcelJS.CellValue) => {
  const target = getWritableCell(ws, row, col);
  target.value = value;
};

const clearCellSafe = (ws: ExcelJS.Worksheet, row: number, col: number) => {
  setCellValueSafe(ws, row, col, null);
};

const fetchXlsxTemplate = async (templatePaths: string[]) => {
  for (const templatePath of templatePaths) {
    const separator = templatePath.includes('?') ? '&' : '?';
    const response = await fetch(`${templatePath}${separator}v=${Date.now()}`);
    if (!response.ok) continue;

    const buffer = await response.arrayBuffer();
    const signature = new Uint8Array(buffer.slice(0, 2));
    const isZipFile = signature[0] === 0x50 && signature[1] === 0x4b;
    if (isZipFile) return buffer;
  }

  throw new Error(`Template file not found or invalid: ${templatePaths.join(', ')}`);
};

const deepClone = <T>(value: T): T => {
  if (value == null) return value;
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
};

const normalizePageSetup = (pageSetup: Partial<ExcelJS.PageSetup>) => {
  const safePageSetup = deepClone(pageSetup);
  const pageSetupModel = safePageSetup as Partial<ExcelJS.PageSetup> & Record<string, unknown>;
  const maxSafeDpi = 1200;

  if (!safePageSetup.horizontalDpi || safePageSetup.horizontalDpi > maxSafeDpi) {
    safePageSetup.horizontalDpi = 300;
  }

  if (!safePageSetup.verticalDpi || safePageSetup.verticalDpi > maxSafeDpi) {
    safePageSetup.verticalDpi = 300;
  }

  delete pageSetupModel.firstPageNumber;
  delete pageSetupModel.useFirstPageNumber;
  delete pageSetupModel.usePrinterDefaults;
  delete pageSetupModel.copies;

  // Fit print/save layout to a single page.
  delete safePageSetup.scale;
  safePageSetup.fitToPage = true;
  safePageSetup.fitToWidth = 1;
  safePageSetup.fitToHeight = 1;

  return safePageSetup;
};

const normalizeWorksheetProperties = (properties: Partial<ExcelJS.WorksheetProperties>) => {
  const safeProperties = deepClone(properties);
  delete safeProperties.outlineProperties;
  return safeProperties;
};

const copyCellFormat = (source: ExcelJS.Cell, target: ExcelJS.Cell) => {
  if (source.style) target.style = deepClone(source.style);
  if (source.note) target.note = deepClone(source.note);
  if (source.dataValidation) target.dataValidation = deepClone(source.dataValidation);
  if (source.numFmt) target.numFmt = source.numFmt;
  if (source.font) target.font = deepClone(source.font);
  if (source.alignment) target.alignment = deepClone(source.alignment);
  if (source.fill) target.fill = deepClone(source.fill);
  if (source.border) target.border = deepClone(source.border);
};

const forceFontColor = (
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
  argb: string,
) => {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(r, c);
      cell.font = { ...(cell.font ?? {}), color: { argb } };
    }
  }
};

const cloneWorksheetToWorkbook = (wb: ExcelJS.Workbook, templateWs: ExcelJS.Worksheet, sheetName: string) => {
  const ws = wb.addWorksheet(sheetName, {
    properties: normalizeWorksheetProperties(templateWs.properties),
    pageSetup: normalizePageSetup(templateWs.pageSetup),
    headerFooter: deepClone(templateWs.headerFooter),
    views: deepClone(templateWs.views),
    state: templateWs.state,
  });

  for (let c = 1; c <= templateWs.columnCount; c++) {
    const srcCol = templateWs.getColumn(c);
    const dstCol = ws.getColumn(c);
    dstCol.width = srcCol.width;
    dstCol.hidden = srcCol.hidden;
    dstCol.outlineLevel = srcCol.outlineLevel;
    if (srcCol.style) dstCol.style = deepClone(srcCol.style);
  }

  for (let r = 1; r <= templateWs.rowCount; r++) {
    const srcRow = templateWs.getRow(r);
    const dstRow = ws.getRow(r);
    dstRow.height = srcRow.height;
    dstRow.hidden = srcRow.hidden;
    dstRow.outlineLevel = srcRow.outlineLevel;

    srcRow.eachCell({ includeEmpty: true }, (srcCell, colNumber) => {
      const dstCell = dstRow.getCell(colNumber);
      dstCell.value = deepClone(srcCell.value);
      copyCellFormat(srcCell, dstCell);
    });
  }

  const merges = templateWs.model?.merges ?? [];
  merges.forEach((range) => ws.mergeCells(range));

  for (let r = 1; r <= templateWs.rowCount; r++) {
    const srcRow = templateWs.getRow(r);
    const dstRow = ws.getRow(r);
    srcRow.eachCell({ includeEmpty: true }, (srcCell, colNumber) => {
      copyCellFormat(srcCell, dstRow.getCell(colNumber));
    });
  }

  return ws;
};

const fillMonthlyReportSheet = (ws: ExcelJS.Worksheet, params: {
  monthYearStr: string;
  shortMonthTh: string;
  shortYear: string;
  prevShortMonthTh: string;
  prevShortYear: string;
  carryForward: number;
  incomes: Transaction[];
  expenses: Transaction[];
  pageIndex: number;
  pageCount: number;
  incomePageStart: number;
  expensePageStart: number;
  incomeRowsPerPage: number;
  expenseRowsPerPage: number;
  rowsDisplay: number;
}) => {
  const {
    monthYearStr,
    shortMonthTh,
    shortYear,
    prevShortMonthTh,
    prevShortYear,
    carryForward,
    incomes,
    expenses,
    pageIndex,
    pageCount,
    incomePageStart,
    expensePageStart,
    incomeRowsPerPage,
    expenseRowsPerPage,
    rowsDisplay,
  } = params;
  const pageIncomes = incomes.slice(incomePageStart, incomePageStart + incomeRowsPerPage);
  const pageExpenses = expenses.slice(expensePageStart, expensePageStart + expenseRowsPerPage);

  // คำนวณยอดรวมทั้งสิ้นของหน้าที่แล้ว (เทียบเท่า row 39 ของหน้าก่อน)
  // รายรับยกมา = carryForward (ยอดคงเหลือเดือนก่อน) + รายรับสะสมทุกรายการก่อนหน้านี้
  const prevIncomes = incomes.slice(0, incomePageStart);
  const prevExpenses = expenses.slice(0, expensePageStart);
  const prevIncomeTotal = prevIncomes.reduce((sum, t) => sum + t.amount, 0);
  const prevExpenseTotal = prevExpenses.reduce((sum, t) => sum + t.amount, 0);
  const incomeCarryTotal = carryForward + prevIncomeTotal;  // ยอดรวมทั้งสิ้นฝั่งรายรับของหน้าก่อน
  const expenseCarryTotal = prevExpenseTotal;               // ยอดรวมทั้งสิ้นฝั่งรายจ่ายของหน้าก่อน

  const carryForwardLabelCell = ws.getCell('F41');
  const isLastPage = pageIndex === pageCount - 1;

  if (pageCount > 1 && !isLastPage) {
    carryForwardLabelCell.value = `คงเหลือยกไปหน้าที่ ${pageCount}`;
    carryForwardLabelCell.font = {
      ...(carryForwardLabelCell.font ?? {}),
      color: { argb: 'FFFF0000' },
      bold: true,
    };
    ws.getCell('I41').value = null;
    ws.getCell('J41').value = null;
  } else {
    carryForwardLabelCell.value = 'คงเหลือ';
    carryForwardLabelCell.font = {
      ...(carryForwardLabelCell.font ?? {}),
      color: { argb: 'FF000000' },
    };
  }

  for (let r = 7; r <= 38; r++) {
    for (let c = 1; c <= 10; c++) clearCellSafe(ws, r, c);
  }

  // ใส่ชื่อเดือนปีฝั่งซ้าย (col A)
  ws.getCell(7, 1).value = monthYearStr;
  if (ws.getCell(7, 3).font) {
    ws.getCell(7, 1).font = { ...ws.getCell(7, 3).font, color: { argb: 'FFFF0000' } };
  }

  if (pageIndex === 0) {
    ws.getCell(7, 3).value = `ยอดยกมา ${prevShortMonthTh}. ${prevShortYear}`;
    // ใส่ยอดคงเหลือจากเดือนก่อน (carryForward)
    ws.getCell(7, 4).value = carryForward !== 0 ? Math.floor(Math.abs(carryForward)) : null;
    const sCf = Math.round((Math.abs(carryForward) - Math.floor(Math.abs(carryForward))) * 100);
    ws.getCell(7, 5).value = sCf > 0 ? sCf : null;
  } else {
    ws.getCell(7, 3).value = `ยอดรายรับยกมา ${shortMonthTh} ${shortYear} หน้าที่ ${pageIndex}`;
    // ใส่ยอดรวมทั้งสิ้นรายรับจากหน้าก่อน (carryForward + รายรับสะสม)
    ws.getCell(7, 4).value = incomeCarryTotal !== 0 ? Math.floor(incomeCarryTotal) : null;
    const sInc = Math.round((incomeCarryTotal - Math.floor(incomeCarryTotal)) * 100);
    ws.getCell(7, 5).value = sInc > 0 ? sInc : null;

    // ใส่ยอดสะสมรายจ่ายจากหน้าก่อน
    ws.getCell(7, 8).value = `ยอดรายจ่ายยกมา ${shortMonthTh} ${shortYear} หน้าที่ ${pageIndex}`;
    ws.getCell(7, 9).value = expenseCarryTotal !== 0 ? Math.floor(expenseCarryTotal) : null;
    const sExp = Math.round((expenseCarryTotal - Math.floor(expenseCarryTotal)) * 100);
    ws.getCell(7, 10).value = sExp > 0 ? sExp : null;
  }

  // ทำให้ทุก cell ใน row 7 ที่มีข้อความเป็นสีแดง
  for (let c = 1; c <= 10; c++) {
    const cell = ws.getCell(7, c);
    cell.font = { ...(cell.font ?? {}), color: { argb: 'FFFF0000' } };
  }

  // ใส่ชื่อเดือนปีฝั่งขวา (F-G) แบบ merge และ center เฉพาะหน้าที่ 2 ขึ้นไป
  try { ws.unMergeCells('F7:G7'); } catch { /* ไม่ได้ merge อยู่แล้ว */ }
  ws.mergeCells('F7:G7');
  const cellFG7 = ws.getCell('F7');
  if (pageIndex > 0) {
    cellFG7.value = monthYearStr;
    cellFG7.alignment = { horizontal: 'center', vertical: 'bottom' };
    cellFG7.font = { ...(cellFG7.font ?? {}), color: { argb: 'FFFF0000' } };
  } else {
    cellFG7.value = null;
  }

  // ปรับ border ของ F7:G7
  const cellF7 = ws.getCell(7, 6);
  cellF7.border = {
    ...(cellF7.border ?? {}),
    bottom: { style: 'hair', color: { argb: 'FF000000' } },
  };

  // ถ้ามีรายการล้นไปหน้าถัดไป ให้แสดงแค่ rowsDisplay (30) รายการ เพื่อเว้น row 38 ไว้แสดง "ต่อหน้าที่"
  // ถ้าเป็นหน้าสุดท้าย (ไม่มีล้น) แสดงได้ครบ incomeRowsPerPage (31) รายการ (row 8–38)
  const incomeHasMore = incomes.length > incomePageStart + incomeRowsPerPage;
  const expenseHasMore = expenses.length > expensePageStart + expenseRowsPerPage;
  const visibleIncomes = incomeHasMore ? pageIncomes.slice(0, rowsDisplay) : pageIncomes;
  const visibleExpenses = expenseHasMore ? pageExpenses.slice(0, rowsDisplay) : pageExpenses;

  // Fill incomes from row 8
  const incomeRowStart = 8;
  let lastIncomeDay: number | null = null;
  visibleIncomes.forEach((inc, idx) => {
    const r = incomeRowStart + idx;
    const day = new Date(inc.date).getDate();
    ws.getCell(r, 2).value = day !== lastIncomeDay ? day : null;
    lastIncomeDay = day;
    ws.getCell(r, 3).value = inc.note;
    ws.getCell(r, 4).value = Math.floor(inc.amount);
    const s = Math.round((inc.amount - Math.floor(inc.amount)) * 100);
    ws.getCell(r, 5).value = s > 0 ? s : null;
    ws.getCell(r, 5).alignment = { horizontal: 'left' };
  });

  // Fill expenses from row 8
  const expenseRowStart = 8;
  let lastExpenseDay: number | null = null;
  visibleExpenses.forEach((exp, idx) => {
    const r = expenseRowStart + idx;
    const day = new Date(exp.date).getDate();
    ws.getCell(r, 7).value = day !== lastExpenseDay ? day : null;
    lastExpenseDay = day;
    ws.getCell(r, 8).value = exp.note;
    ws.getCell(r, 9).value = Math.floor(exp.amount);
    const s = Math.round((exp.amount - Math.floor(exp.amount)) * 100);
    ws.getCell(r, 10).value = s > 0 ? s : null;
    ws.getCell(r, 10).alignment = { horizontal: 'left' };
  });

  forceFontColor(ws, 8, 38, 1, 10, 'FF000000');

  // Check if incomes exceed current page → แสดง "ต่อหน้าที่" ที่ row 38
  if (incomeHasMore) {
    const continueIncomeCell = ws.getCell(38, 3);
    continueIncomeCell.value = `ต่อหน้าที่ ${pageIndex + 2}`;
    continueIncomeCell.font = {
      name: 'Trirong',
      size: 8,
      bold: true,
      color: { argb: 'FFFF0000' }
    };
    continueIncomeCell.alignment = { horizontal: 'center' };
  }

  // Check if expenses exceed current page → แสดง "ต่อหน้าที่" ที่ row 38
  if (expenseHasMore) {
    const continueExpenseCell = ws.getCell(38, 8);
    continueExpenseCell.value = `ต่อหน้าที่ ${pageIndex + 2}`;
    continueExpenseCell.font = {
      name: 'Trirong',
      size: 8,
      bold: true,
      color: { argb: 'FFFF0000' }
    };
    continueExpenseCell.alignment = { horizontal: 'center' };
  }

  // SUM ครอบคลุม row 8–38 (รวมแถวที่ 38 ที่อาจมีรายการสุดท้าย)
  ws.getCell(39, 4).value = { formula: 'SUM(D8:D38)+INT(SUM(E8:E38)/100)' };
  ws.getCell(39, 5).value = { formula: 'MOD(SUM(E8:E38),100)' };
  ws.getCell(39, 9).value = { formula: 'SUM(I8:I38)+INT(SUM(J8:J38)/100)' };
  ws.getCell(39, 10).value = { formula: 'MOD(SUM(J8:J38),100)' };

  [4, 5, 9, 10].forEach(col => {
    const targetCell = ws.getCell(39, col);
    const sourceCell = ws.getCell(40, col);
    if (sourceCell.font) targetCell.font = { ...sourceCell.font };
    if (sourceCell.alignment) targetCell.alignment = { ...sourceCell.alignment };
    if (sourceCell.numFmt) targetCell.numFmt = sourceCell.numFmt;
  });

  for (let row = 39; row <= 41; row++) {
    for (let col = 1; col <= 10; col++) {
      const cell = ws.getCell(row, col);
      const value = cell.value;
      const isNumericCell = typeof value === 'number'
        || (typeof value === 'object' && value !== null && ('formula' in value || 'sharedFormula' in value));
      if (isNumericCell) {
        cell.font = { ...(cell.font ?? {}), size: 9 };
      }
    }
  }

  const originalNameCell = ws.getCell('F47');
  const originalNameValue = originalNameCell.value;
  const originalNameStyle = originalNameCell.style;

  ws.unMergeCells('F47:J47');
  ws.getCell('F47').value = null;
  ws.getCell('G47').value = null;
  const nameCell = ws.getCell('H47');
  const trimmedName = typeof originalNameValue === 'string'
    ? originalNameValue.replace(/^\s+/, '')
    : originalNameValue;
  nameCell.value = trimmedName;
  nameCell.style = { ...(originalNameStyle ?? {}) };
  nameCell.alignment = { horizontal: 'left' };

  ws.mergeCells('I47:J47');
  const pageCell = ws.getCell('I47');
  if (pageCount > 1) {
    pageCell.value = `หน้า ${pageIndex + 1}`;
    pageCell.font = { ...(pageCell.font ?? {}), name: 'Trirong', bold: true, color: { argb: 'FFFF0000' } };
    pageCell.alignment = { horizontal: 'right' };
  } else {
    pageCell.value = null;
  }

  // ปรับความสูงแถว (Row Height) ให้เป็น 21px (15.75 points) ทุกแถวยกเว้นแถวที่ 4 และ 44
  // Keep only the header/signature rows taller; all other monthly rows stay compact.
  const rowCount = ws.rowCount;
  for (let r = 1; r <= rowCount; r++) {
    const row = ws.getRow(r);
    if (r === 4) {
      row.height = 4.5; // 4.5 points = 6 pixels
    } else if (r === 44) {
      row.height = 8.25; // 8.25 points = 11 pixels
    } else {
      row.height = [1, 43, 47].includes(r) ? 18 : 15.75;
    }
  }
};

// ===========================================================
// แบบที่ 1: รายงานรายเดือน (Monthly Report)
// ===========================================================
export const generateMonthlyReport = async ({ transactions, targetDate }: { transactions: Transaction[], targetDate: Date }) => {
  const response = await fetch('/test4.xlsx');
  if (!response.ok) throw new Error("Template file not found: /test4.xlsx");
  const templateBuffer = await response.arrayBuffer();

  const templateWb = new ExcelJS.Workbook();
  await templateWb.xlsx.load(templateBuffer);
  const templateWs = templateWb.worksheets[0];
  const targetMonthIndex = targetDate.getMonth();
  const targetYear = targetDate.getFullYear();
  const buddhistYear = toBuddhistYear(targetDate);
  const shortYear = toShortYear(targetDate);
  const shortMonthTh = shortMonthNames[targetMonthIndex];

  const prevDate = new Date(targetYear, targetMonthIndex - 1, 1);
  const prevShortMonthTh = shortMonthNames[prevDate.getMonth()];
  const prevShortYear = toShortYear(prevDate);

  const monthlyTx = transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === targetMonthIndex && d.getFullYear() === targetYear;
  }).sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) {
      return dateA - dateB;
    }
    // If same date, sort by createdAt
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  const incomes = monthlyTx.filter(t => t.type === 'income');
  const expenses = monthlyTx.filter(t => t.type === 'expense');

  const prevTx = transactions.filter(t => new Date(t.date) < new Date(targetYear, targetMonthIndex, 1));
  const carryForward = prevTx.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);

  const INCOME_ROWS_PER_PAGE = 31;   // ความจุสูงสุดต่อหน้า (รวม row 38 ที่อาจเป็นรายการสุดท้าย)
  const EXPENSE_ROWS_PER_PAGE = 31;
  const ROWS_DISPLAY = 30;           // จำนวนแถวที่แสดงได้เมื่อมีรายการล้นหน้าถัดไป (row 38 ถูกใช้แสดง "ต่อหน้าที่")

  // คำนวณ pageStart แบบ dynamic: แต่ละหน้าแสดง ROWS_DISPLAY (30) ถ้ามีล้น หรือ ROWS_PER_PAGE (31) ถ้าหน้าสุดท้าย
  const getPageStart = (listLen: number, targetPage: number): number => {
    let start = 0;
    for (let p = 0; p < targetPage; p++) {
      const hasMore = listLen > start + INCOME_ROWS_PER_PAGE;
      start += hasMore ? ROWS_DISPLAY : listLen - start;
    }
    return start;
  };

  // นับจำนวนหน้าจาก capacity จริง โดยจำลอง getPageStart ไปเรื่อยๆ จนครบ
  const calcPageCount = (total: number): number => {
    if (total === 0) return 1;
    let pages = 0;
    let start = 0;
    while (start < total) {
      const hasMore = total > start + INCOME_ROWS_PER_PAGE;
      start += hasMore ? ROWS_DISPLAY : total - start;
      pages++;
    }
    return pages;
  };

  const incomePages = Math.max(1, calcPageCount(incomes.length));
  const expensePages = Math.max(1, calcPageCount(expenses.length));

  const pageCount = Math.max(1, incomePages, expensePages);

  const workbook = new ExcelJS.Workbook();
  const sheetNameBase = `${shortMonthTh}${shortYear}`;

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const pageSuffix = pageIndex === 0 ? '' : `-${pageIndex}`;
    const sheetName = `${sheetNameBase}${pageSuffix}`;
    const sheet = cloneWorksheetToWorkbook(workbook, templateWs, sheetName);

    sheet.getCell(2, 1).value = `ประจำปี ${buddhistYear} ( 1 ต.ค. ${parseInt(shortYear, 10) - 1} - 30 มิ.ย. ${shortYear} )`;
    sheet.getCell(5, 1).value = `พ.ศ. ${buddhistYear}`;
    sheet.getCell(5, 6).value = `พ.ศ. ${buddhistYear}`;

    // pageStart คำนวณแบบ dynamic ตาม hasMore จริงของแต่ละหน้า
    const incomePageStart = getPageStart(incomes.length, pageIndex);
    const expensePageStart = getPageStart(expenses.length, pageIndex);

    fillMonthlyReportSheet(sheet, {
      monthYearStr: `${shortMonthTh} ${shortYear}`,
      shortMonthTh,
      shortYear,
      prevShortMonthTh,
      prevShortYear,
      carryForward,
      incomes,
      expenses,
      pageIndex,
      pageCount,
      incomePageStart,
      expensePageStart,
      incomeRowsPerPage: INCOME_ROWS_PER_PAGE,
      expenseRowsPerPage: EXPENSE_ROWS_PER_PAGE,
      rowsDisplay: ROWS_DISPLAY,
    });
  }

  const bufferOut = await workbook.xlsx.writeBuffer({ useStyles: true, useSharedStrings: true });
  downloadBlob(bufferOut as ArrayBuffer, `รายงานประจำเดือน_${sheetNameBase}.xlsx`);
};

// ===========================================================
// แบบที่ 2: รายงานสรุปช่วงเดือน (Range Report)
// ===========================================================
export const generateRangeReport = async ({ transactions, targetDate, rangeMonths }: { transactions: Transaction[], targetDate: Date, rangeMonths: number }) => {
  try {
  const templateBuffer = await fetchXlsxTemplate(['/sheet4.xlsx']);

  const templateWb = new ExcelJS.Workbook();
  await templateWb.xlsx.load(templateBuffer);
  const templateWs = templateWb.worksheets[0];

  // template มี 9 data rows (row 9–17), ถ้า rangeMonths > 9 ต้องแทรก row เพิ่มหลัง row 16
  const TEMPLATE_DATA_ROWS = 9;
  const extraRows = Math.max(0, rangeMonths - TEMPLATE_DATA_ROWS);

  // สร้าง worksheet ใหม่โดย copy template ทีละ row
  // ถ้า extraRows > 0 ให้แทรก row 16 ซ้ำ extraRows ครั้งหลัง row 16 ก่อนที่จะ copy row 17+
  const newWb = new ExcelJS.Workbook();
  const newWs = newWb.addWorksheet(templateWs.name, {
    properties: normalizeWorksheetProperties(templateWs.properties),
    pageSetup: normalizePageSetup(templateWs.pageSetup),
    headerFooter: deepClone(templateWs.headerFooter),
    views: deepClone(templateWs.views),
    state: templateWs.state,
  });

  // copy column widths
  for (let c = 1; c <= templateWs.columnCount; c++) {
    const srcCol = templateWs.getColumn(c);
    const dstCol = newWs.getColumn(c);
    dstCol.width = srcCol.width;
    dstCol.hidden = srcCol.hidden;
    dstCol.outlineLevel = srcCol.outlineLevel;
    if (srcCol.style) dstCol.style = deepClone(srcCol.style);
  }

  // copy rows พร้อมแทรก row 16 ซ้ำ extraRows ครั้ง
  // NOTE: ไม่ copy merge state ใน cell เพราะจะ merge ใหม่ทีหลังทั้งหมด
  let dstRowNum = 1;
  for (let srcRowNum = 1; srcRowNum <= templateWs.rowCount; srcRowNum++) {
    const srcRow = templateWs.getRow(srcRowNum);

    const copyRowTo = (dst: number) => {
      const dstRow = newWs.getRow(dst);
      dstRow.height = srcRow.height;
      dstRow.hidden = srcRow.hidden;
      dstRow.outlineLevel = srcRow.outlineLevel;
      srcRow.eachCell({ includeEmpty: true }, (srcCell, col) => {
        const dstCell = dstRow.getCell(col);
        const val = srcCell.value;
        // strip shared formula และ formula ทั้งหมดออก เหลือแค่ style
        // (data rows จะถูก overwrite ค่าทีหลังอยู่แล้ว)
        const isFormula = val && typeof val === 'object' && ('formula' in val || 'sharedFormula' in val);
        if (!isFormula && (!srcCell.isMerged || srcCell.master === srcCell)) {
          dstCell.value = deepClone(val);
        } else {
          dstCell.value = null;
        }
        if (srcCell.style) dstCell.style = deepClone(srcCell.style);
        if (srcCell.font) dstCell.font = deepClone(srcCell.font);
        if (srcCell.alignment) dstCell.alignment = deepClone(srcCell.alignment);
        if (srcCell.fill) dstCell.fill = deepClone(srcCell.fill);
        if (srcCell.border) dstCell.border = deepClone(srcCell.border);
        if (srcCell.numFmt) dstCell.numFmt = srcCell.numFmt;
      });
    };

    copyRowTo(dstRowNum);
    dstRowNum++;

    // หลัง row 16 ของ template ให้แทรก row 16 ซ้ำ extraRows ครั้ง
    if (srcRowNum === 16 && extraRows > 0) {
      for (let e = 0; e < extraRows; e++) {
        copyRowTo(dstRowNum);
        dstRowNum++;
      }
    }
  }

  // copy merges โดยเลื่อน row ที่อยู่หลัง row 16 ลงไป extraRows
  const merges = templateWs.model?.merges ?? [];
  merges.forEach((range) => {
    const match = range.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    if (!match) return;
    const [, c1, r1str, c2, r2str] = match;
    const r1 = parseInt(r1str);
    const r2 = parseInt(r2str);
    // row ที่ > 16 ให้เลื่อนลง extraRows
    const newR1 = r1 > 16 ? r1 + extraRows : r1;
    const newR2 = r2 > 16 ? r2 + extraRows : r2;
    // ถ้า merge ครอบ row 16 และมี extraRows ให้ขยาย merge ด้วย
    const finalR2 = (r1 <= 16 && r2 >= 16 && extraRows > 0) ? r2 + extraRows : newR2;
    try {
      newWs.mergeCells(`${c1}${newR1}:${c2}${finalR2}`);
    } catch { /* skip */ }
  });

  // copy format รอบที่ 2 หลัง merge เพื่อให้ border ของ merged cells ถูกต้อง
  // สำหรับ row ที่ถูกแทรกใหม่ (extraRows) ให้ copy format จาก row 16 ของ template
  let dstRowNum2 = 1;
  for (let srcRowNum = 1; srcRowNum <= templateWs.rowCount; srcRowNum++) {
    const srcRow = templateWs.getRow(srcRowNum);
    const applyFormat = (dst: number) => {
      const dstRow = newWs.getRow(dst);
      srcRow.eachCell({ includeEmpty: true }, (srcCell, col) => {
        copyCellFormat(srcCell, dstRow.getCell(col));
      });
    };
    applyFormat(dstRowNum2);
    dstRowNum2++;
    if (srcRowNum === 16 && extraRows > 0) {
      for (let e = 0; e < extraRows; e++) {
        applyFormat(dstRowNum2);
        dstRowNum2++;
      }
    }
  }

  const ws = newWs;
  const wb = newWb;

  const buddhistYear = toBuddhistYear(targetDate);

  setCellValueSafe(ws, 2, 1, `สรุปบัญชีรายรับ - รายจ่ายประจำปี พ.ศ.${buddhistYear}`);
  setCellValueSafe(ws, 6, 1, `พ.ศ. ${buddhistYear}`);
  setCellValueSafe(ws, 6, 6, `พ.ศ. ${buddhistYear}`);

  // sumRow = 18 + extraRows (row รวมทั้งสิ้น)
  const sumRow = 18 + extraRows;

  // clear data rows ทั้งหมด (row 8 ถึงก่อน sumRow)
  for (let r = 8; r < sumRow; r++) {
    for (let c = 1; c <= 10; c++) clearCellSafe(ws, r, c);
  }

  const rangeStart = new Date(targetDate);
  rangeStart.setMonth(targetDate.getMonth() - rangeMonths + 1);
  rangeStart.setDate(1);

  const firstMonthShort = shortMonthNames[rangeStart.getMonth()];
  const lastMonthShort = shortMonthNames[targetDate.getMonth()];
  const displayYear = toShortYear(targetDate);
  const displayRangeName = `สรุปยอดเดือน ${firstMonthShort} - ${lastMonthShort} ${displayYear}`;

  // เปลี่ยนชื่อ Sheet
  ws.name = displayRangeName.substring(0, 31);

  const prevRangeTx = transactions.filter(t => new Date(t.date) < rangeStart);
  const cfRange = prevRangeTx.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);

  setCellValueSafe(ws, 8, 3, 'ยอดยกมา');
  if (cfRange !== 0) {
    setCellValueSafe(ws, 8, 4, Math.floor(cfRange));
    const s = Math.round((cfRange - Math.floor(cfRange)) * 100);
    setCellValueSafe(ws, 8, 5, s > 0 ? s : null);
  }

  let totalInc = 0;
  let totalExp = 0;

  for (let i = 0; i < rangeMonths; i++) {
    const r = 9 + i;
    const curDate = new Date(rangeStart);
    curDate.setMonth(rangeStart.getMonth() + i);

    const mTx = transactions.filter(t => {
      const d = new Date(t.date);
      return d.getMonth() === curDate.getMonth() && d.getFullYear() === curDate.getFullYear();
    });

    const mInc = mTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const mExp = mTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    totalInc += mInc;
    totalExp += mExp;

    const mName = monthNames[curDate.getMonth()];
    const mYear = toShortYear(curDate);

    setCellValueSafe(ws, r, 1, mName);
    setCellValueSafe(ws, r, 2, mYear);
    setCellValueSafe(ws, r, 3, `รวมรายรับเดือน${mName}`);
    setCellValueSafe(ws, r, 4, mInc > 0 ? Math.floor(mInc) : null);
    const sInc = Math.round((mInc - Math.floor(mInc)) * 100);
    setCellValueSafe(ws, r, 5, sInc > 0 ? sInc : null);

    setCellValueSafe(ws, r, 6, mName);
    setCellValueSafe(ws, r, 7, mYear);
    setCellValueSafe(ws, r, 8, `รวมรายจ่ายเดือน${mName}`);
    setCellValueSafe(ws, r, 9, mExp > 0 ? Math.floor(mExp) : null);
    const sExp = Math.round((mExp - Math.floor(mExp)) * 100);
    setCellValueSafe(ws, r, 10, sExp > 0 ? sExp : null);
  }

  const grandInc = cfRange + totalInc;
  const balance = grandInc - totalExp;

  // ถ้ามี extraRows ให้ copy format ของ template row 18–20 มาใส่ sumRow, sumRow+1, sumRow+2
  if (extraRows > 0) {
    [18, 19, 20].forEach((templateRowNum, idx) => {
      const tRow = templateWs.getRow(templateRowNum);
      const dstR = sumRow + idx;
      const dstRow = ws.getRow(dstR);
      dstRow.height = tRow.height;
      tRow.eachCell({ includeEmpty: true }, (srcCell, col) => {
        const dstCell = dstRow.getCell(col);
        const val = srcCell.value;
        const isFormula = val && typeof val === 'object' && ('formula' in val || 'sharedFormula' in val);
        if (!isFormula && (!srcCell.isMerged || srcCell.master === srcCell)) {
          dstCell.value = deepClone(val);
        } else {
          dstCell.value = null;
        }
        copyCellFormat(srcCell, dstCell);
      });
    });
  }

  // row 18: label + ตัวเลข
  setCellValueSafe(ws, sumRow, 1, 'รวมรายรับประจำปี');
  setCellValueSafe(ws, sumRow, 6, 'รวมรายจ่ายประจำปีทั้งสิ้น');
  setCellValueSafe(ws, sumRow, 4, Math.floor(totalInc));
  setCellValueSafe(ws, sumRow, 5, totalInc !== 0 ? Math.round((totalInc - Math.floor(totalInc)) * 100) : null);
  setCellValueSafe(ws, sumRow, 9, Math.floor(totalExp));
  setCellValueSafe(ws, sumRow, 10, totalExp !== 0 ? Math.round((totalExp - Math.floor(totalExp)) * 100) : null);

  // row 19: label + ตัวเลข
  const carryRow = sumRow + 1;
  setCellValueSafe(ws, carryRow, 1, 'รวมทั้งยอดยกมา');
  setCellValueSafe(ws, carryRow, 4, grandInc !== 0 ? Math.floor(grandInc) : null);
  setCellValueSafe(ws, carryRow, 5, grandInc !== 0 ? Math.round((grandInc - Math.floor(grandInc)) * 100) : null);
  const lastDayOfMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
  setCellValueSafe(ws, carryRow, 6, `ยอดคงเหลือ ณ วันที่ ${lastDayOfMonth} ${monthNames[targetDate.getMonth()]} ${buddhistYear}`);
  setCellValueSafe(ws, carryRow, 9, balance !== 0 ? Math.floor(balance) : null);
  setCellValueSafe(ws, carryRow, 10, balance !== 0 ? Math.round((balance - Math.floor(balance)) * 100) : null);

  // row 20: label + ยอดคงเหลือ
  const totalIncRow = sumRow + 2;
  setCellValueSafe(ws, totalIncRow, 6, 'รวมรายรับประจำปีทั้งสิ้น');
  setCellValueSafe(ws, totalIncRow, 9, balance !== 0 ? Math.floor(balance) : null);
  setCellValueSafe(ws, totalIncRow, 10, balance !== 0 ? Math.round((balance - Math.floor(balance)) * 100) : null);

  // บังคับ format ตัวเลข (มีลูกน้ำ) สำหรับช่องบาท (Column 4 และ 9)
  for (let r = 8; r <= totalIncRow; r++) {
    const cell4 = ws.getCell(r, 4);
    const cell9 = ws.getCell(r, 9);
    cell4.numFmt = '#,##0';
    cell9.numFmt = '#,##0';
  }

  forceFontColor(ws, 1, totalIncRow + 6, 1, 10, 'FF000000');

  // ถ้าช่วงเดือนเกิน 3 เดือน ให้ปรับ font size ในช่องตารางเล็ก (row 8 ถึงก่อน sumRow) เป็น 8
  if (rangeMonths > 3) {
    for (let r = 8; r < sumRow; r++) {
      for (let c = 1; c <= 10; c++) {
        const cell = ws.getCell(r, c);
        cell.font = { ...(cell.font ?? {}), size: 8 };
      }
    }
  }

  // ปรับความสูงแถวเป็น 21px (15.75 points) ทุกแถวยกเว้นแถวที่ 5, sumRow+3 (21), sumRow+5 (23)
  // Keep special range report rows from the template; set regular rows to 26px.
  const rangeRowCount = ws.rowCount;
  for (let r = 1; r <= rangeRowCount; r++) {
    if (r !== 5 && r !== (sumRow + 3) && r !== (sumRow + 5)) {
      ws.getRow(r).height = 19.5;
    }
  }

  wb.eachSheet((_sheet, id) => {
    if (id !== ws.id) wb.removeWorksheet(id);
  });

  const buffer = await wb.xlsx.writeBuffer({ useStyles: true, useSharedStrings: true });
  const safeFileName = `${displayRangeName}.xlsx`;
  downloadBlob(buffer as ArrayBuffer, safeFileName);
  } catch (err) {
    console.error('[generateRangeReport] ERROR:', err);
    alert('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
  }
};

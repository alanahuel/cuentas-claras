/** Monthly rows returned by /api/summary for the selected year. */
export interface MonthRow {
  month: number;
  income: number;
  expenses: number;
  profit: number;
  count: number;
  vat_paid: number;
  irpf_paid: number;
  other_paid: number;
  tax_paid: number;
  payments_recorded: boolean;
}

export const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export const sumOf = (rows: MonthRow[], key: "income" | "expenses" | "profit" | "tax_paid") =>
  rows.reduce((total, row) => total + row[key], 0);

export const quarterRows = (rows: MonthRow[], quarter: number) => rows.slice((quarter - 1) * 3, quarter * 3);

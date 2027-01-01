import { getAllExpensesForExport } from "@/db/queries";

const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;

export async function GET() {
  const rows = await getAllExpensesForExport();
  const csv = [
    "date,amount,category,note",
    ...rows.map((r) => [r.date, r.amount, esc(r.category), esc(r.note)].join(",")),
  ].join("\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="expenses.csv"`,
    },
  });
}

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getAllProducts, PRODUCT_CSV_HEADER, productToCsvRow } from "@/lib/products";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Download all products as CSV. Admin-only. */
export async function GET() {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const products = await getAllProducts();
  const rows: (string | number | boolean)[][] = [
    [...PRODUCT_CSV_HEADER],
    ...products.map(productToCsvRow),
  ];
  const csv = toCsv(rows);
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="k0bra-products-${stamp}.csv"`,
    },
  });
}

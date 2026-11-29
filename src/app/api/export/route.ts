import { NextResponse } from "next/server";
import { requireAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import type { Adjustment, Box, Part, Shelf } from "@/lib/types";

/** Full warehouse backup from cloud Postgres (requires firm-PIN session). */
export async function GET(request: Request) {
  const denied = await requireAccess(request);
  if (denied) return denied;

  const shelves = await sql<Shelf>(`select * from shelves order by name asc`);
  const boxes = await sql<Box>(`select * from boxes order by code asc`);
  const parts = await sql<Part>(`select * from parts order by name asc`);
  const adjustments = await sql<Adjustment>(
    `select * from adjustments order by created_at desc`,
  );

  const stamp = new Date().toISOString().slice(0, 10);
  const payload = {
    exported_at: new Date().toISOString(),
    app: "LagerQR",
    shelves,
    boxes,
    parts,
    adjustments,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lagerqr-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

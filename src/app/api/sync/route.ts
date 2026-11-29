import { NextResponse } from "next/server";
import { requireAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import { ensurePartCodesOnServer } from "@/lib/part-codes";
import { ensureShelfCodesOnServer } from "@/lib/shelf-codes";
import type { Adjustment, Box, Part, Shelf } from "@/lib/types";

export async function GET(request: Request) {
  const denied = await requireAccess(request);
  if (denied) return denied;

  await ensureShelfCodesOnServer();
  await ensurePartCodesOnServer();

  const shelves = await sql<Shelf>(`select * from shelves order by name asc`);
  const boxes = await sql<Box>(`select * from boxes order by code asc`);
  const parts = await sql<Part>(`select * from parts order by name asc`);
  const adjustments = await sql<Adjustment>(
    `select * from adjustments order by created_at desc limit 500`,
  );
  return NextResponse.json({ shelves, boxes, parts, adjustments });
}

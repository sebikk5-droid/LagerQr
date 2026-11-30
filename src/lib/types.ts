export type Shelf = {
  id: string;
  code: string;
  name: string;
  location: string;
  created_at: string;
  box_count?: number;
  /** Teile on this shelf (in Behältern + direkt am Regal). */
  part_count?: number;
};

export type Box = {
  id: string;
  shelf_id: string;
  code: string;
  name: string;
  notes: string;
  created_at: string;
  shelf_name?: string;
  part_count?: number;
};

export type Part = {
  id: string;
  /** QR / Scan-Code, z. B. TEIL-01 */
  code: string;
  /** Null when the part sits directly on a shelf (no Behälter). */
  box_id: string | null;
  shelf_id: string | null;
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  notes: string;
  updated_at: string;
};

export type Adjustment = {
  id: string;
  part_id: string;
  old_quantity: number;
  new_quantity: number;
  note: string;
  created_at: string;
  part_name?: string;
};

export type BoxDetail = Box & {
  parts: Part[];
  recent_adjustments: Adjustment[];
};

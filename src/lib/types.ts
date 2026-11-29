export type Shelf = {
  id: string;
  name: string;
  location: string;
  created_at: string;
  box_count?: number;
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
  box_id: string;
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

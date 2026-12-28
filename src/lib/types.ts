export type RoundingMode = 'raw' | 'round';
export type RoundIncrement = 0 | 100 | 500 | 1000;
export type BillStatus = 'draft' | 'ready' | 'shared';

export type Bill = {
  id: string;
  ownerId: string;
  title: string | null;
  billDate: string;
  subtotal: number;
  discount: number;
  serviceCharge: number;
  tax: number;
  total: number;
  roundingMode: RoundingMode;
  roundIncrement?: RoundIncrement;
  status: BillStatus;
  receiptPath: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BillItem = {
  id: string;
  billId: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  position: number;
  uncertain: boolean;
  addedByGuest?: boolean;
  addedByName?: string | null;
};

export type Participant = {
  id: string;
  billId: string;
  name: string;
  position: number;
};

export type ItemAssignment = {
  itemId: string;
  participantId: string;
};

export type ReceiptItemDraft = {
  name: string;
  qty: number;
  unitPrice: number;
  uncertain?: boolean;
};

export type ReceiptExtraction = {
  title?: string | null;
  billDate?: string | null;
  items: ReceiptItemDraft[];
  discount: number;
  serviceCharge: number;
  tax: number;
  total: number;
};

export type RootStackParamList = {
  Home: undefined;
  NewBill: undefined;
  BillReview: { billId: string };
  EditItems: { billId: string };
  EditCharges: { billId: string };
  Reprocess: { billId: string };
  Participants: { billId: string };
  AssignItems: { billId: string };
  SplitSummary: { billId: string };
  Settings: undefined;
  SharedBill: { token: string };
};

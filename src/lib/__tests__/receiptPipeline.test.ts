import {
  createDraftBill,
  requestExtraction,
  saveExtraction,
  uploadReceipt,
  type ExtractionResponse,
} from '../bills';
import { processReceipt } from '../receiptPipeline';

jest.mock('../bills', () => ({
  createDraftBill: jest.fn(),
  uploadReceipt: jest.fn(),
  requestExtraction: jest.fn(),
  saveExtraction: jest.fn(),
}));

const createMock = createDraftBill as jest.MockedFunction<typeof createDraftBill>;
const uploadMock = uploadReceipt as jest.MockedFunction<typeof uploadReceipt>;
const requestMock = requestExtraction as jest.MockedFunction<typeof requestExtraction>;
const saveMock = saveExtraction as jest.MockedFunction<typeof saveExtraction>;

const response: ExtractionResponse = {
  extraction: {
    title: 'Warung',
    billDate: null,
    items: [{ name: 'Nasi', qty: 1, unitPrice: 25000 }],
    discount: 0,
    serviceCharge: 0,
    tax: 0,
    total: 25000,
  },
  meta: { model: 'deepseek-flash', durationMs: 1000, uncertainCount: 0 },
};

beforeEach(() => {
  jest.clearAllMocks();
  createMock.mockResolvedValue('bill-1');
  uploadMock.mockResolvedValue('user-1/bill-1/receipt.jpg');
  requestMock.mockResolvedValue(response);
  saveMock.mockResolvedValue();
});

describe('processReceipt', () => {
  it('membuat tagihan, mengunggah, membaca, lalu menyimpan berurutan', async () => {
    const events: string[] = [];
    createMock.mockImplementation(async () => {
      events.push('create');
      return 'bill-1';
    });
    uploadMock.mockImplementation(async () => {
      events.push('upload');
      return 'path';
    });
    requestMock.mockImplementation(async () => {
      events.push('extract');
      return response;
    });
    saveMock.mockImplementation(async () => {
      events.push('save');
    });

    const result = await processReceipt({
      userId: 'user-1',
      photoUri: 'file:///photo.jpg',
      onBillCreated: () => events.push('created'),
      onStage: (stage) => events.push(stage),
    });

    expect(events).toEqual([
      'create',
      'created',
      'uploading',
      'upload',
      'reading',
      'extract',
      'saving',
      'save',
    ]);
    expect(result.billId).toBe('bill-1');
    expect(result.response).toBe(response);
  });

  it('memakai tagihan yang sudah ada tanpa membuat tagihan baru', async () => {
    const result = await processReceipt({
      userId: 'user-1',
      billId: 'bill-existing',
      photoUri: 'file:///photo.jpg',
    });

    expect(createMock).not.toHaveBeenCalled();
    expect(uploadMock).toHaveBeenCalledWith('user-1', 'bill-existing', 'file:///photo.jpg');
    expect(result.billId).toBe('bill-existing');
  });

  it('meneruskan kegagalan unggah tanpa menyimpan hasil', async () => {
    uploadMock.mockRejectedValue(new Error('Foto gagal diunggah'));

    await expect(
      processReceipt({
        userId: 'user-1',
        photoUri: 'file:///photo.jpg',
      }),
    ).rejects.toThrow('Foto gagal diunggah');

    expect(requestMock).not.toHaveBeenCalled();
    expect(saveMock).not.toHaveBeenCalled();
  });
});

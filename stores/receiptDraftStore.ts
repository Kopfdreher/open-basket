import { create } from 'zustand';
import { enrichItemWithProduce } from '@/domain/basketAnalysis';
import type { BasketItem, ExtractedReceipt, ShopLocation } from '@/domain/schemas';

export interface ReceiptDraftState {
  imageUri: string | null;
  merchantName: string;
  purchaseDate: string;
  currency: string;
  totalAmount: number | null;
  shop: ShopLocation | null;
  items: BasketItem[];

  setImageUri: (uri: string | null) => void;
  setMerchantName: (name: string) => void;
  setPurchaseDate: (date: string) => void;
  setCurrency: (currency: string) => void;
  setTotalAmount: (amount: number | null) => void;
  setShop: (shop: ShopLocation | null) => void;
  loadFromExtractedReceipt: (receipt: ExtractedReceipt) => void;
  addItem: (item: BasketItem) => void;
  updateItem: (id: string, patch: Partial<BasketItem>) => void;
  removeItem: (id: string) => void;
  resetDraft: () => void;
}

const initialState = {
  imageUri: null as string | null,
  merchantName: '',
  purchaseDate: new Date().toISOString().slice(0, 10),
  currency: 'EUR',
  totalAmount: null as number | null,
  shop: null as ShopLocation | null,
  items: [] as BasketItem[],
};

export const useReceiptDraftStore = create<ReceiptDraftState>((set) => ({
  ...initialState,

  setImageUri: (imageUri) => set({ imageUri }),
  setMerchantName: (merchantName) => set({ merchantName }),
  setPurchaseDate: (purchaseDate) => set({ purchaseDate }),
  setCurrency: (currency) => set({ currency }),
  setTotalAmount: (totalAmount) => set({ totalAmount }),
  setShop: (shop) => set({ shop }),

  loadFromExtractedReceipt: (receipt) =>
    set((state) => ({
      merchantName: receipt.merchantName ?? state.merchantName,
      purchaseDate: receipt.purchaseDate ?? state.purchaseDate,
      currency: receipt.currency ?? state.currency,
      totalAmount: receipt.totalAmount ?? state.totalAmount,
      items: receipt.items.map((item, index) =>
        enrichItemWithProduce({
          id: `${Date.now()}-${index}`,
          rawName: item.rawName,
          quantity: item.quantity ?? 1,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          matchSource: 'unmatched',
          isProduce: false,
        })
      ),
    })),

  addItem: (item) =>
    set((state) => ({
      items: [...state.items, enrichItemWithProduce(item)],
    })),

  updateItem: (id, patch) =>
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })),

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),

  resetDraft: () =>
    set({
      ...initialState,
      purchaseDate: new Date().toISOString().slice(0, 10),
    }),
}));

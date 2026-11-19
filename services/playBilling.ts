import { Capacitor, registerPlugin } from '@capacitor/core';

export interface PlayBillingOffer {
  basePlanId?: string | null;
  offerId?: string | null;
  offerToken: string;
  formattedPrice?: string | null;
  priceAmountMicros?: number | null;
  priceCurrencyCode?: string | null;
  billingPeriod?: string | null;
  recurrenceMode?: number | null;
}

export interface PlayBillingProduct {
  productId: string;
  title: string;
  description: string;
  offers: PlayBillingOffer[];
  defaultOfferToken?: string | null;
}

export interface PlayBillingPurchase {
  orderId?: string | null;
  packageName?: string | null;
  purchaseToken: string;
  purchaseTime?: number | null;
  purchaseState: 'PURCHASED' | 'PENDING' | 'UNSPECIFIED';
  acknowledged: boolean;
  autoRenewing: boolean;
  products: string[];
}

interface PlayBillingPlugin {
  isAvailable(): Promise<{ available: boolean; responseCode?: number; debugMessage?: string }>;
  getProducts(options: { productIds: string[] }): Promise<{ products: PlayBillingProduct[] }>;
  purchaseSubscription(options: {
    productId: string;
    offerToken?: string;
  }): Promise<{ purchase: PlayBillingPurchase; pending?: boolean }>;
  getActiveSubscriptions(options?: { productIds?: string[] }): Promise<{ purchases: PlayBillingPurchase[] }>;
  restorePurchases(options?: { productIds?: string[] }): Promise<{ purchases: PlayBillingPurchase[] }>;
  openManageSubscriptions(): Promise<void>;
}

const PlayBilling = registerPlugin<PlayBillingPlugin>('PlayBilling');

export const PLAY_MONTHLY_PRODUCT_ID =
  (import.meta as any).env?.VITE_PLAY_BILLING_PRODUCT_ID ?? 'mei_blindado_mensal';

export const isNativeAndroidBilling = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const getPlayMonthlyProducts = async () => {
  if (!isNativeAndroidBilling()) return [];
  const { products } = await PlayBilling.getProducts({ productIds: [PLAY_MONTHLY_PRODUCT_ID] });
  return products;
};

export const purchasePlayMonthlySubscription = async (offerToken?: string) =>
  PlayBilling.purchaseSubscription({
    productId: PLAY_MONTHLY_PRODUCT_ID,
    offerToken,
  });

export const restorePlayMonthlySubscription = async () =>
  PlayBilling.restorePurchases({ productIds: [PLAY_MONTHLY_PRODUCT_ID] });

export const getActivePlayMonthlySubscriptions = async () =>
  PlayBilling.getActiveSubscriptions({ productIds: [PLAY_MONTHLY_PRODUCT_ID] });

export const openPlaySubscriptionManager = async () => PlayBilling.openManageSubscriptions();

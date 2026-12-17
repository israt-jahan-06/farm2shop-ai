import { Language, Order, OrderStatus, ProductId } from '@krishi/shared';
import { FarmerView, ListedHarvest, OrdersSubTab } from '../farmerContent';

export type MoneyTab = 'order' | 'week';

export type FarmerAgentAction =
  | {
      type: 'navigate';
      view: Exclude<FarmerView, 'register'>;
      ordersTab?: OrdersSubTab;
      moneyTab?: MoneyTab;
    }
  | {
      type: 'list_harvest';
      productId: ProductId;
      cropName?: string;
      cropNameBn?: string;
      kg: number;
      pricePerKg?: number;
      scheduleEn?: string;
      scheduleBn?: string;
      hasPhoto?: boolean;
      photoUri?: string;
    }
  | {
      type: 'remove_last_harvest';
      productId?: ProductId;
    }
  | {
      type: 'accept_featured_order';
    }
  | {
      type: 'decline_featured_order';
    }
  | {
      type: 'undo_featured_order';
    }
  | {
      type: 'update_order_status';
      status: OrderStatus;
      orderId?: string;
      crop?: ProductId;
      all?: boolean;
    }
  | {
      type: 'mark_order_prepared';
      orderId?: string;
      scheduleEn?: string;
      scheduleBn?: string;
    }
  | {
      type: 'complete_handover';
      orderId?: string;
    }
  | {
      type: 'rate_rider';
      rating: number;
      comment?: string;
      orderId?: string;
    }
  | {
      type: 'call_driver';
    }
  | {
      type: 'read_market_rates';
      productId?: ProductId;
    }
  | {
      type: 'show_money';
      tab: MoneyTab;
      showDamagePhoto?: boolean;
    }
  | {
      type: 'submit_dispute';
      reason?: string;
    }
  | {
      type: 'call_support';
    }
  | {
      type: 'change_language';
      lang: Language;
    }
  | {
      type: 'read_summary';
    }
  | {
      type: 'sign_out';
    };

export type SellCropDraft = {
  productId?: ProductId;
  cropName?: string;
  cropNameBn?: string;
  kg?: number;
  pricePerKg?: number;
  scheduleEn?: string;
  scheduleBn?: string;
  hasPhoto?: boolean;
  photoUri?: string;
};

export type PendingFollowUp =
  | {
      kind: 'sell_crop';
      draft: SellCropDraft;
      missing: ('crop' | 'kg' | 'price')[];
    }
  | {
      kind: 'capture_photo';
      draft: SellCropDraft;
    }
  | {
      kind: 'pick_order';
      status: OrderStatus;
      alsoPrepare?: boolean;
      alsoHandover?: boolean;
      scheduleEn?: string;
      scheduleBn?: string;
      candidateIds: string[];
    }
  | {
      kind: 'rate_rider';
      orderId?: string;
    };

export type PendingConfirmation = {
  summary: string;
  actions: FarmerAgentAction[];
};

export type FarmerAppSnapshot = {
  lang: Language;
  farmerName: string;
  view: Exclude<FarmerView, 'register'>;
  ordersTab: OrdersSubTab;
  moneyTab: MoneyTab;
  orderPrepared: boolean;
  handoverDone: boolean;
  disputeSubmitted: boolean;
  pendingFollowUp?: PendingFollowUp | null;
  pendingConfirmation?: PendingConfirmation | null;
  orders: Order[];
  listedHarvests: ListedHarvest[];
  recentTurns?: { transcript: string; reply: string }[];
};

export type AgentPlan = {
  reply: string;
  actions: FarmerAgentAction[];
  engine: 'gemini' | 'local';
  nextFollowUp?: PendingFollowUp | null;
  pendingConfirmation?: PendingConfirmation | null;
  confirmedPending?: boolean;
  cancelledPending?: boolean;
  openCamera?: boolean;
  triggerCameraCapture?: boolean;
};

export type ExecutedActionRecord = {
  id: string;
  label: string;
  action: FarmerAgentAction;
  success: boolean;
};

export type AgentTurn = {
  id: string;
  transcript: string;
  reply: string;
  actions: ExecutedActionRecord[];
  engine: 'gemini' | 'local';
  timestamp: string;
};

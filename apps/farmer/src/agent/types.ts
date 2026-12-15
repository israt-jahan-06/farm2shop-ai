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
      kg: number;
      pricePerKg?: number;
      hasPhoto?: boolean;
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
    }
  | {
      type: 'complete_handover';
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

export type FarmerAppSnapshot = {
  lang: Language;
  farmerName: string;
  view: Exclude<FarmerView, 'register'>;
  ordersTab: OrdersSubTab;
  moneyTab: MoneyTab;
  featuredOrderStatus: OrderStatus;
  orderPrepared: boolean;
  handoverDone: boolean;
  disputeSubmitted: boolean;
  orders: Order[];
  listedHarvests: ListedHarvest[];
};

export type AgentPlan = {
  reply: string;
  actions: FarmerAgentAction[];
  engine: 'gemini' | 'local';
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

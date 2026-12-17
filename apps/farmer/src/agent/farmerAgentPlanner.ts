import {
  BUYER_PRODUCE_CATALOG,
  FARM_PRODUCTS,
  formatScheduleFromDate,
  GeminiContent,
  GeminiFunctionDeclaration,
  GeminiToolExecutionResult,
  isGeminiTransportAvailable,
  Language,
  Order,
  OrderStatus,
  ProductId,
  runGeminiToolLoop,
} from '@krishi/shared';
import {
  FarmerView,
  formatFarmerCurrency,
  formatFarmerNumber,
  OrdersSubTab,
} from '../farmerContent';
import {
  AgentPlan,
  FarmerAgentAction,
  FarmerAppSnapshot,
  MoneyTab,
  PendingFollowUp,
  SellCropDraft,
} from './types';

declare const process: {
  env: Record<string, string | undefined>;
};

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const MUTATING_ACTION_TYPES = new Set<FarmerAgentAction['type']>([
  'list_harvest',
  'remove_last_harvest',
  'accept_featured_order',
  'decline_featured_order',
  'undo_featured_order',
  'update_order_status',
  'mark_order_prepared',
  'complete_handover',
  'rate_rider',
  'submit_dispute',
  'sign_out',
]);

export function isMutatingAction(action: FarmerAgentAction): boolean {
  return MUTATING_ACTION_TYPES.has(action.type);
}

function normalizeDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BN_DIGIT_MAP[ch] ?? ch);
}

function getProductInfo(productId: ProductId) {
  return FARM_PRODUCTS.find((p) => p.id === productId) ?? FARM_PRODUCTS[0];
}

export type DetectedProduce = {
  productId: ProductId;
  name: string;
  nameBn: string;
  defaultPrice: number;
};

const PRODUCE_ALIASES: Record<string, RegExp> = {
  tomato: /(tomato|টমেটো|টমাটো|tomat)/i,
  potato: /(potato|আলু|\balu\b|aaloo)/i,
  onion: /(onion|পেঁয়াজ|পেয়াজ|পেয়াজ|peyaj|piyaj|piaj)/i,
  eggplant: /(eggplant|brinjal|বেগুন|begun)/i,
  green_chili: /(green\s*chili|chili|chilli|কাঁচামরিচ|কাঁচা\s*মরিচ|মরিচ|morich)/i,
  garlic: /(garlic|রসুন|roshun|rasun)/i,
  ginger: /(ginger|আদা|\bada\b)/i,
  cucumber: /(cucumber|শসা|shosha|sasha)/i,
  carrot: /(carrot|গাজর|gajor)/i,
  cauliflower: /(cauliflower|ফুলকপি|fulkopi)/i,
  cabbage: /(cabbage|বাঁধাকপি|বাধাকপি|badhakopi)/i,
  pumpkin: /(pumpkin|মিষ্টিকুমড়া|মিষ্টি\s*কুমড়া|কুমড়া|kumra)/i,
  okra: /(okra|lady\s*finger|ঢেঁড়স|ঢেড়স|dherosh)/i,
  bitter_gourd: /(bitter\s*gourd|করলা|উচ্ছে|korola)/i,
  pointed_gourd: /(pointed\s*gourd|পটল|potol)/i,
  bottle_gourd: /(bottle\s*gourd|gourd|লাউ|\blau\b)/i,
  coriander: /(coriander|cilantro|ধনেপাতা|ধনে\s*পাতা|dhonepata)/i,
  red_spinach: /(red\s*spinach|spinach|লাল\s*শাক|শাক|lal\s*shak)/i,
};

function detectProduce(text: string): DetectedProduce | undefined {
  for (const item of BUYER_PRODUCE_CATALOG) {
    const alias = PRODUCE_ALIASES[item.key];
    if (
      alias?.test(text) ||
      text.toLowerCase().includes(item.name.toLowerCase()) ||
      text.includes(item.nameBn)
    ) {
      return {
        productId: item.productId,
        name: item.name,
        nameBn: item.nameBn,
        defaultPrice: getProductInfo(item.productId).pricePerKg,
      };
    }
  }
  return undefined;
}

function extractCustomCropName(text: string): string | undefined {
  const cleaned = normalizeDigits(text)
    .replace(/\d+(?:\.\d+)?/g, ' ')
    .replace(
      /\b(kg|kilo|kilogram|mon|maund|tk|taka|per|at|for|sell|list|add|post|have|i|crop|harvest|today|tomorrow|morning|afternoon|evening|night|please|my)\b/gi,
      ' '
    )
    .replace(
      /(কেজি|মণ|মন|টাকা|দরে|দাম|রেট|প্রতি|বিক্রি|লিস্ট|যোগ|করো|করুন|করতে|চাই|আছে|আমার|আজ|আগামীকাল|কাল|সকাল|দুপুর|বিকাল|সন্ধ্যা|ফসল|নতুন|তালিকা|দিতে)/g,
      ' '
    )
    .replace(/[@৳/.,!?'"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length >= 2 && cleaned.length <= 28) {
    return cleaned;
  }
  return undefined;
}

function parseVoiceSchedule(text: string): {
  scheduleEn: string;
  scheduleBn: string;
} | null {
  const lower = normalizeDigits(text).toLowerCase();
  const hasToday = /(today|আজ|আজকে)/i.test(lower);
  const hasTomorrow = /(tomorrow|আগামীকাল|কাল\b|কালকে)/i.test(lower);
  const hasMorning = /(morning|সকাল)/i.test(lower);
  const hasNoon = /(noon|afternoon|দুপুর)/i.test(lower);
  const hasLateAfternoon = /(বিকাল|বিকেল|evening)/i.test(lower);
  const hasEvening = /(সন্ধ্যা|রাতে|night)/i.test(lower);

  if (
    !hasToday &&
    !hasTomorrow &&
    !hasMorning &&
    !hasNoon &&
    !hasLateAfternoon &&
    !hasEvening
  ) {
    return null;
  }

  const dayOffset = hasTomorrow ? 1 : 0;
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + dayOffset);

  let timeEn = '8:00 - 9:00 AM';
  let timeBn = 'সকাল ৮:০০-৯:০০';
  if (hasNoon) {
    timeEn = '2:00 - 3:00 PM';
    timeBn = 'দুপুর ২:০০-৩:০০';
  } else if (hasLateAfternoon) {
    timeEn = '5:00 - 6:00 PM';
    timeBn = 'বিকাল ৫:০০-৬:০০';
  } else if (hasEvening) {
    timeEn = '7:00 - 8:00 PM';
    timeBn = 'সন্ধ্যা ৭:০০-৮:০০';
  }

  const formatted = formatScheduleFromDate(targetDate, timeEn, timeBn, dayOffset);
  return { scheduleEn: formatted.en, scheduleBn: formatted.bn };
}

function parseHarvestNumbers(
  text: string,
  bareRole?: 'kg' | 'price'
): { kg?: number; pricePerKg?: number } {
  const normalized = normalizeDigits(text).toLowerCase();
  let kg: number | undefined;
  let pricePerKg: number | undefined;

  const monMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:মণ|মন|maund|mon)/i);
  if (monMatch) {
    kg = Math.round(Number(monMatch[1]) * 40);
  }

  const kgMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogram|কেজি|কে\.?জি)/i);
  if (kgMatch) {
    kg = Math.round(Number(kgMatch[1]));
  }

  const priceUnitMatch = normalized.match(
    /(?:৳|tk|taka|টাকা)\s*(\d+)|(\d+)\s*(?:৳|tk|taka|টাকা|per\s*kg|\/\s*kg|দরে|দামে)/i
  );
  if (priceUnitMatch) {
    const raw = Number(priceUnitMatch[1] ?? priceUnitMatch[2]);
    if (raw > 0 && raw !== kg) {
      pricePerKg = Math.round(raw);
    }
  } else {
    const keywordPriceMatch = normalized.match(
      /(?:দাম|রেট|দর|price|rate)\s*(?:হলো|হবে|is|=|:)?\s*(\d+)/i
    );
    if (keywordPriceMatch) {
      const raw = Number(keywordPriceMatch[1]);
      if (raw > 0 && raw !== kg) {
        pricePerKg = Math.round(raw);
      }
    }
  }

  if (kg === undefined && pricePerKg === undefined) {
    const allNums = [...normalized.matchAll(/\b(\d+)\b/g)]
      .map((m) => Number(m[1]))
      .filter((n) => n > 0 && n <= 10000);
    if (allNums.length === 1) {
      if (bareRole === 'price') {
        pricePerKg = allNums[0];
      } else {
        kg = allNums[0];
      }
    } else if (allNums.length >= 2) {
      kg = allNums[0];
      pricePerKg = allNums[1];
    }
  }

  return { kg, pricePerKg };
}

function isAffirmative(text: string): boolean {
  const normalized = normalizeDigits(text).trim().toLowerCase();
  if (!normalized) return false;
  if (/(^|\s)(না|নাহ|বাতিল|থাক|no|nope|cancel|don't|do not)(\s|$)/i.test(normalized)) {
    return false;
  }
  return (
    /^(হ্যাঁ|হ্যা|হাঁ|জি|জ্বি|ঠিক আছে|ওকে|কনফার্ম|নিশ্চিত|করো|করুন|হবে|অবশ্যই|দিন|দাও|যোগ করো|গ্রহণ করো|yes|yeah|yep|yup|confirm|confirmed|ok|okay|sure|proceed|do it|go ahead|add it|list it|accept it|sounds good)\b/i.test(
      normalized
    ) ||
    /(নিশ্চিত করো|কনফার্ম করো|confirm করো|হ্যাঁ করো|yes please|yes confirm)/i.test(
      normalized
    )
  );
}

function isNegativeOrCancel(text: string): boolean {
  const normalized = normalizeDigits(text).trim().toLowerCase();
  if (!normalized) return false;
  return /^(না|নাহ|না থাক|থাক|বাতিল|ক্যানসেল|দরকার নেই|বাদ|বাদ দাও|no|nope|cancel|stop|never\s*mind|abort)\b/i.test(
    normalized
  );
}

export function describeAction(
  action: FarmerAgentAction,
  lang: Language
): string {
  switch (action.type) {
    case 'navigate': {
      const viewNames: Record<Exclude<FarmerView, 'register'>, { bn: string; en: string }> = {
        home: { bn: 'বাড়ি স্ক্রিন খোলা হয়েছে', en: 'Opened Home screen' },
        add_harvest: { bn: 'ফসল বিক্রি স্ক্রিন খোলা হয়েছে', en: 'Opened Add Harvest' },
        orders: { bn: 'অর্ডার স্ক্রিন খোলা হয়েছে', en: 'Opened Orders' },
        money: { bn: 'টাকা ও হিসাব খোলা হয়েছে', en: 'Opened Money screen' },
        help: { bn: 'সাহায্য স্ক্রিন খোলা হয়েছে', en: 'Opened Help screen' },
      };
      if (action.view === 'orders' && action.ordersTab) {
        const subNames: Record<OrdersSubTab, { bn: string; en: string }> = {
          new: { bn: 'নতুন অর্ডার ট্যাব', en: 'New Order tab' },
          prepare: { bn: 'প্রস্তুতি ট্যাব', en: 'Prepare tab' },
          handover: { bn: 'হস্তান্তর ট্যাব', en: 'Handover tab' },
          all: { bn: 'সব অর্ডার তালিকা', en: 'All Orders tab' },
        };
        return subNames[action.ordersTab][lang];
      }
      return viewNames[action.view][lang];
    }
    case 'list_harvest': {
      const prod = getProductInfo(action.productId);
      const crop =
        lang === 'bn'
          ? action.cropNameBn || action.cropName || prod.nameBn
          : action.cropName || prod.name;
      const kg = formatFarmerNumber(action.kg, lang);
      const rate = formatFarmerCurrency(
        action.pricePerKg ?? prod.pricePerKg,
        lang
      );
      return lang === 'bn'
        ? `${kg} কেজি ${crop} (${rate}/কেজি) তালিকাভুক্ত`
        : `Listed ${kg} kg ${crop} (${rate}/kg)`;
    }
    case 'remove_last_harvest':
      return lang === 'bn'
        ? 'সর্বশেষ তালিকাভুক্ত ফসল মুছে ফেলা হয়েছে'
        : 'Removed latest harvest listing';
    case 'accept_featured_order':
      return lang === 'bn' ? 'নতুন অর্ডার গ্রহণ করা হয়েছে' : 'Accepted pending order';
    case 'decline_featured_order':
      return lang === 'bn' ? 'নতুন অর্ডার বাতিল করা হয়েছে' : 'Declined pending order';
    case 'undo_featured_order':
      return lang === 'bn'
        ? 'অর্ডার পুনরায় পেন্ডিং করা হয়েছে'
        : 'Restored order to pending';
    case 'update_order_status': {
      const statusBn =
        action.status === 'accepted'
          ? 'গ্রহণ'
          : action.status === 'rejected'
            ? 'বাতিল'
            : 'পুনরায় পেন্ডিং';
      const statusEn =
        action.status === 'accepted'
          ? 'Accepted'
          : action.status === 'rejected'
            ? 'Declined'
            : 'Restored';
      if (action.all) {
        return lang === 'bn'
          ? `সব অর্ডার ${statusBn}`
          : `${statusEn} all orders`;
      }
      if (action.crop) {
        const prod = getProductInfo(action.crop);
        return lang === 'bn'
          ? `${prod.nameBn} অর্ডার ${statusBn}`
          : `${statusEn} ${prod.name} order`;
      }
      return lang === 'bn' ? `অর্ডার ${statusBn}` : `${statusEn} order`;
    }
    case 'mark_order_prepared':
      return lang === 'bn'
        ? 'ক্রেট পিকআপের জন্য প্রস্তুত'
        : 'Marked crates ready for pickup';
    case 'complete_handover':
      return lang === 'bn'
        ? 'QR ও হস্তান্তর সম্পন্ন'
        : 'Confirmed QR & driver handover';
    case 'rate_rider':
      return lang === 'bn'
        ? `চালককে ${formatFarmerNumber(action.rating, 'bn')} স্টার রেটিং দেওয়া হয়েছে`
        : `Rated driver ${action.rating} stars`;
    case 'call_driver':
      return lang === 'bn' ? 'ড্রাইভারকে কল করা হচ্ছে' : 'Calling pickup driver';
    case 'read_market_rates':
      return lang === 'bn'
        ? 'আজকের বাজার দর পড়ে শোনানো হয়েছে'
        : 'Read today’s market rates';
    case 'show_money':
      return action.tab === 'week'
        ? lang === 'bn'
          ? 'সাপ্তাহিক আয় ও লাভ'
          : 'Weekly earnings summary'
        : lang === 'bn'
          ? 'অর্ডার পেমেন্টের হিসাব'
          : 'Order payment breakdown';
    case 'submit_dispute':
      return lang === 'bn'
        ? 'টাকা কর্তনের অভিযোগ জমা'
        : 'Submitted payment deduction dispute';
    case 'call_support':
      return lang === 'bn' ? 'হেল্পলাইনে কল করা হচ্ছে' : 'Calling support helpline';
    case 'change_language':
      return action.lang === 'bn' ? 'বাংলা চালু করা হয়েছে' : 'Switched to English';
    case 'read_summary':
      return lang === 'bn' ? 'আজকের কাজের সারসংক্ষেপ' : 'Daily status summary';
    case 'sign_out':
      return lang === 'bn' ? 'সাইন আউট করা হয়েছে' : 'Signed out';
  }
}

export function buildExecutedReply(
  actions: FarmerAgentAction[],
  lang: Language
): string {
  const labels = actions
    .filter((a) => a.type !== 'navigate')
    .map((a) => describeAction(a, lang));
  if (labels.length === 0) {
    return lang === 'bn' ? 'কাজটি সম্পন্ন হয়েছে।' : 'Done.';
  }
  return lang === 'bn'
    ? `হয়ে গেছে! ${labels.join(' এবং ')}।`
    : `Done! ${labels.join(' and ')}.`;
}

function getSellMissing(draft: SellCropDraft): ('crop' | 'kg' | 'price')[] {
  const missing: ('crop' | 'kg' | 'price')[] = [];
  if (!draft.cropName && !draft.productId) missing.push('crop');
  if (!draft.kg || draft.kg <= 0) missing.push('kg');
  if (!draft.pricePerKg || draft.pricePerKg <= 0) missing.push('price');
  return missing;
}

function buildSellFollowUpPrompt(
  draft: SellCropDraft,
  missing: ('crop' | 'kg' | 'price')[],
  lang: Language
): string {
  const cropLabel =
    lang === 'bn' ? draft.cropNameBn || draft.cropName : draft.cropName;
  const capturedParts: string[] = [];
  if (cropLabel) capturedParts.push(cropLabel);
  if (draft.kg) {
    capturedParts.push(
      lang === 'bn' ? `${formatFarmerNumber(draft.kg, 'bn')} কেজি` : `${draft.kg} kg`
    );
  }
  if (draft.pricePerKg) {
    capturedParts.push(
      lang === 'bn'
        ? `${formatFarmerCurrency(draft.pricePerKg, 'bn')}/কেজি`
        : `${formatFarmerCurrency(draft.pricePerKg, 'en')}/kg`
    );
  }

  const ack =
    capturedParts.length > 0
      ? lang === 'bn'
        ? `${capturedParts.join(', ')} পেয়েছি। `
        : `Got ${capturedParts.join(', ')}. `
      : '';

  if (lang === 'bn') {
    const needMap: Record<'crop' | 'kg' | 'price', string> = {
      crop: 'কোন ফসল',
      kg: 'কত কেজি',
      price: 'কেজি প্রতি কত টাকা দাম',
    };
    const needText = missing.map((m) => needMap[m]).join(', ');
    return `${ack}দয়া করে বলুন: ${needText}?`;
  }

  const needMapEn: Record<'crop' | 'kg' | 'price', string> = {
    crop: 'which crop',
    kg: 'how many kg',
    price: 'price per kg in taka',
  };
  const needTextEn = missing.map((m) => needMapEn[m]).join(', ');
  return `${ack}Please tell me: ${needTextEn}?`;
}

function formatOrderSummaryLine(order: Order, lang: Language): string {
  const crop = lang === 'bn' ? order.cropBn : order.crop;
  const shop = lang === 'bn' ? order.shopBn : order.shop;
  const kg = formatFarmerNumber(order.kg, lang);
  const payout = formatFarmerCurrency(order.payout, lang);
  return lang === 'bn'
    ? `${kg} কেজি ${crop} (${shop}, আপনি পাবেন ${payout})`
    : `${kg} kg ${crop} for ${shop} (payout ${payout})`;
}

export function buildConfirmationSummary(
  actions: FarmerAgentAction[],
  snapshot: FarmerAppSnapshot
): string {
  const lang = snapshot.lang;
  const mutating = actions.filter(isMutatingAction);
  if (mutating.length === 0) return '';

  // Single crop sale confirmation
  const listAction = mutating.find(
    (a): a is Extract<FarmerAgentAction, { type: 'list_harvest' }> =>
      a.type === 'list_harvest'
  );
  if (listAction && mutating.length === 1) {
    const prod = getProductInfo(listAction.productId);
    const crop =
      lang === 'bn'
        ? listAction.cropNameBn || listAction.cropName || prod.nameBn
        : listAction.cropName || prod.name;
    const rate = listAction.pricePerKg ?? prod.pricePerKg;
    const total = listAction.kg * rate;
    const sched = lang === 'bn' ? listAction.scheduleBn : listAction.scheduleEn;
    const photoNoteBn = listAction.hasPhoto ? 'ছবিসহ' : 'ছবি ছাড়া';
    const photoNoteEn = listAction.hasPhoto ? 'with photo' : 'without photo';
    if (lang === 'bn') {
      const schedPart = sched ? `, সময়: ${sched}` : '';
      return `নিশ্চিত করুন: ${formatFarmerNumber(listAction.kg, 'bn')} কেজি ${crop}, কেজি প্রতি ${formatFarmerCurrency(rate, 'bn')} (মোট ${formatFarmerCurrency(total, 'bn')}, ${photoNoteBn}${schedPart}) বিক্রি তালিকায় যোগ করব কি? হ্যাঁ বা না বলুন।`;
    }
    const schedPart = sched ? `, schedule: ${sched}` : '';
    return `Please confirm: List ${listAction.kg} kg ${crop} at ${formatFarmerCurrency(rate, 'en')}/kg (total ${formatFarmerCurrency(total, 'en')}, ${photoNoteEn}${schedPart})? Say Yes to confirm or No to cancel.`;
  }

  // Order lifecycle actions (may combine accept + prepare + handover)
  const orderActions = mutating.filter(
    (a) =>
      a.type === 'update_order_status' ||
      a.type === 'accept_featured_order' ||
      a.type === 'decline_featured_order' ||
      a.type === 'undo_featured_order' ||
      a.type === 'mark_order_prepared' ||
      a.type === 'complete_handover'
  );
  if (orderActions.length > 0 && orderActions.length === mutating.length) {
    const statusAction = orderActions.find(
      (a): a is Extract<FarmerAgentAction, { type: 'update_order_status' }> =>
        a.type === 'update_order_status'
    );
    const prepareAction = orderActions.find(
      (a): a is Extract<FarmerAgentAction, { type: 'mark_order_prepared' }> =>
        a.type === 'mark_order_prepared'
    );
    const handoverAction = orderActions.find(
      (a): a is Extract<FarmerAgentAction, { type: 'complete_handover' }> =>
        a.type === 'complete_handover'
    );

    const targetId =
      statusAction?.orderId ?? prepareAction?.orderId ?? handoverAction?.orderId;
    const targetOrder =
      (targetId ? snapshot.orders.find((o) => o.id === targetId) : undefined) ??
      snapshot.orders.find((o) => o.status === 'pending') ??
      snapshot.orders.find((o) => o.status === 'accepted') ??
      snapshot.orders[0];

    const stepLabels = orderActions.map((a) => describeAction(a, lang));
    if (statusAction?.all) {
      const pendingCount = snapshot.orders.filter((o) => o.status === 'pending').length;
      return lang === 'bn'
        ? `নিশ্চিত করুন: ${formatFarmerNumber(pendingCount, 'bn')}টি পেন্ডিং অর্ডারে "${stepLabels.join(' → ')}" সম্পন্ন করব কি? হ্যাঁ বা না বলুন।`
        : `Please confirm: Execute "${stepLabels.join(' → ')}" on ${pendingCount} pending order(s)? Say Yes to confirm or No to cancel.`;
    }

    const orderDetail = targetOrder ? formatOrderSummaryLine(targetOrder, lang) : '';
    const sched =
      lang === 'bn' ? prepareAction?.scheduleBn : prepareAction?.scheduleEn;
    if (lang === 'bn') {
      const schedPart = sched ? `, পিকআপ: ${sched}` : '';
      return `নিশ্চিত করুন: ${orderDetail}${schedPart} — "${stepLabels.join(' → ')}" সম্পন্ন করব কি? হ্যাঁ বা না বলুন।`;
    }
    const schedPart = sched ? `, pickup: ${sched}` : '';
    return `Please confirm: ${orderDetail}${schedPart} — proceed with "${stepLabels.join(' → ')}"? Say Yes to confirm or No to cancel.`;
  }

  // Fallback for other mutating actions (remove harvest, rate rider, dispute, sign out)
  const parts = mutating.map((a) => {
    if (a.type === 'remove_last_harvest') {
      const target = a.productId
        ? snapshot.listedHarvests.find((h) => h.productId === a.productId) ??
          snapshot.listedHarvests[0]
        : snapshot.listedHarvests[0];
      if (target) {
        const c = lang === 'bn' ? target.cropBn : target.crop;
        return lang === 'bn'
          ? `${formatFarmerNumber(target.kg, 'bn')} কেজি ${c} লিস্টিং মুছে ফেলা`
          : `remove ${target.kg} kg ${c} listing`;
      }
    }
    return describeAction(a, lang);
  });

  return lang === 'bn'
    ? `নিশ্চিত করুন: ${parts.join(', ')} — এই কাজটি সম্পন্ন করব কি? হ্যাঁ বা না বলুন।`
    : `Please confirm: ${parts.join(', ')} — should I proceed? Say Yes to confirm or No to cancel.`;
}

function buildSellCameraPrompt(draft: SellCropDraft, lang: Language): string {
  const prod = getProductInfo(draft.productId ?? 'tomato');
  const crop =
    lang === 'bn'
      ? draft.cropNameBn || draft.cropName || prod.nameBn
      : draft.cropName || prod.name;
  const kg = formatFarmerNumber(draft.kg ?? 0, lang);
  const rate = formatFarmerCurrency(draft.pricePerKg ?? prod.pricePerKg, lang);
  if (lang === 'bn') {
    return `${kg} কেজি ${crop}, কেজি প্রতি ${rate} পেয়েছি। এখন ক্যামেরা খোলা হয়েছে — ফসলের ছবি তুলুন, "ছবি তুলুন" বলুন, অথবা "বাদ দিন" বলুন।`;
  }
  return `Got ${kg} kg ${crop} at ${rate}/kg. Camera is open — capture a product photo, say "take photo", or say "skip".`;
}

export function buildSellPhotoConfirmationPlan(
  draft: SellCropDraft,
  photoUri: string | undefined,
  snapshot: FarmerAppSnapshot
): AgentPlan {
  const listAction: FarmerAgentAction = {
    type: 'list_harvest',
    productId: draft.productId ?? 'tomato',
    cropName: draft.cropName,
    cropNameBn: draft.cropNameBn,
    kg: draft.kg ?? 1,
    pricePerKg: draft.pricePerKg,
    scheduleEn: draft.scheduleEn,
    scheduleBn: draft.scheduleBn,
    hasPhoto: Boolean(photoUri),
    photoUri,
  };
  const summary = buildConfirmationSummary([listAction], snapshot);
  return {
    actions: [],
    nextFollowUp: null,
    pendingConfirmation: { summary, actions: [listAction] },
    reply: summary,
    engine: 'local',
  };
}

export function buildMarketRateSpeech(
  lang: Language,
  productId?: ProductId
): string {
  if (productId) {
    const prod = getProductInfo(productId);
    const rate = formatFarmerCurrency(prod.pricePerKg, lang);
    return lang === 'bn'
      ? `আজ ${prod.nameBn}-এর বাজার দর কেজি প্রতি ${rate}।`
      : `Today's market rate for ${prod.name} is ${rate} per kg.`;
  }

  const parts = FARM_PRODUCTS.map((p) => {
    const name = lang === 'bn' ? p.nameBn : p.name;
    const rate = formatFarmerCurrency(p.pricePerKg, lang);
    return `${name} ${rate}`;
  });

  return lang === 'bn'
    ? `আজকের বাজার দর: প্রতি কেজি ${parts.join(', ')}।`
    : `Today's market rates per kg: ${parts.join(', ')}.`;
}

export function buildStatusSummarySpeech(snapshot: FarmerAppSnapshot): string {
  const { lang, farmerName, orders, orderPrepared, handoverDone, listedHarvests } =
    snapshot;
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const acceptedOrders = orders.filter((o) => o.status === 'accepted');
  const totalEarned = acceptedOrders.reduce((sum, o) => sum + o.payout, 0);
  const firstPending = pendingOrders[0];

  if (lang === 'bn') {
    const nextStep = handoverDone
      ? 'আজকের হস্তান্তর সম্পন্ন হয়েছে।'
      : orderPrepared
        ? 'পরবর্তী কাজ হলো ড্রাইভার এলে QR দেখিয়ে ক্রেট হস্তান্তর করা।'
        : acceptedOrders.length > 0
          ? 'পরবর্তী কাজ হলো নিশ্চিত করা অর্ডারটি পিকআপের জন্য প্রস্তুত করা।'
          : firstPending
            ? `পরবর্তী কাজ হলো নতুন ${formatFarmerNumber(firstPending.kg, 'bn')} কেজি ${firstPending.cropBn} অর্ডারটি গ্রহণ করা।`
            : 'এখন কোনো পেন্ডিং অর্ডার নেই। নতুন ফসল বিক্রি করতে পারেন।';

    return `${farmerName}, আপনার ${formatFarmerNumber(pendingOrders.length, 'bn')}টি পেন্ডিং অর্ডার ও ${formatFarmerNumber(listedHarvests.length, 'bn')}টি তালিকাভুক্ত ফসল রয়েছে। মোট আয় ${formatFarmerCurrency(totalEarned, 'bn')}। ${nextStep}`;
  }

  const nextStep = handoverDone
    ? 'Today’s handover is complete.'
    : orderPrepared
      ? 'Next step: hand over the crates with the QR code to the driver.'
      : acceptedOrders.length > 0
        ? 'Next step: prepare your accepted order for pickup.'
        : firstPending
          ? `Next step: accept the ${firstPending.kg} kg ${firstPending.crop} order.`
          : 'No pending orders right now. You can list a new harvest anytime.';

  return `${farmerName}, you have ${pendingOrders.length} pending orders and ${listedHarvests.length} listed harvests. Accepted earnings: ${formatFarmerCurrency(totalEarned, 'en')}. ${nextStep}`;
}

function handlePendingConfirmationTurn(
  transcript: string,
  snapshot: FarmerAppSnapshot
): AgentPlan | null {
  const pending = snapshot.pendingConfirmation;
  if (!pending) return null;
  const lang = snapshot.lang;

  if (isAffirmative(transcript)) {
    return {
      actions: pending.actions,
      confirmedPending: true,
      pendingConfirmation: null,
      nextFollowUp: null,
      reply: buildExecutedReply(pending.actions, lang),
      engine: 'local',
    };
  }

  if (isNegativeOrCancel(transcript)) {
    return {
      actions: [],
      cancelledPending: true,
      pendingConfirmation: null,
      nextFollowUp: null,
      reply: lang === 'bn' ? 'ঠিক আছে, কাজটি বাতিল করা হয়েছে।' : 'Okay, cancelled.',
      engine: 'local',
    };
  }

  // Allow inline parameter edits while confirming a crop sale
  const listIdx = pending.actions.findIndex((a) => a.type === 'list_harvest');
  if (listIdx !== -1) {
    const existing = pending.actions[listIdx] as Extract<
      FarmerAgentAction,
      { type: 'list_harvest' }
    >;
    const normalized = normalizeDigits(transcript).toLowerCase();
    const mentionsPrice = /(price|rate|taka|tk|৳|দাম|দর|টাকা|রেট)/i.test(normalized);
    const mentionsKg = /(kg|kilo|কেজি|মণ|মন|maund)/i.test(normalized);
    const detected = detectProduce(transcript);
    const schedule = parseVoiceSchedule(transcript);
    const { kg, pricePerKg } = parseHarvestNumbers(
      transcript,
      mentionsPrice && !mentionsKg ? 'price' : 'kg'
    );

    if (detected || kg !== undefined || pricePerKg !== undefined || schedule) {
      const updated: Extract<FarmerAgentAction, { type: 'list_harvest' }> = {
        ...existing,
        productId: detected?.productId ?? existing.productId,
        cropName: detected?.name ?? existing.cropName,
        cropNameBn: detected?.nameBn ?? existing.cropNameBn,
        kg: kg ?? existing.kg,
        pricePerKg: pricePerKg ?? existing.pricePerKg,
        scheduleEn: schedule?.scheduleEn ?? existing.scheduleEn,
        scheduleBn: schedule?.scheduleBn ?? existing.scheduleBn,
      };
      const updatedActions = pending.actions.map((a, idx) =>
        idx === listIdx ? updated : a
      );
      const summary = buildConfirmationSummary(updatedActions, snapshot);
      return {
        actions: [],
        nextFollowUp: null,
        pendingConfirmation: { summary, actions: updatedActions },
        reply: summary,
        engine: 'local',
      };
    }
  }

  return null;
}

function handlePendingFollowUpTurn(
  transcript: string,
  snapshot: FarmerAppSnapshot
): AgentPlan | null {
  const followUp = snapshot.pendingFollowUp;
  if (!followUp) return null;
  const lang = snapshot.lang;

  if (isNegativeOrCancel(transcript)) {
    return {
      actions: [],
      cancelledPending: true,
      nextFollowUp: null,
      pendingConfirmation: null,
      reply: lang === 'bn' ? 'ঠিক আছে, বাতিল করা হয়েছে।' : 'Okay, cancelled.',
      engine: 'local',
    };
  }

  if (followUp.kind === 'capture_photo') {
    const normalized = normalizeDigits(transcript).trim().toLowerCase();
    if (
      /(take\s*photo|capture|snap|shoot|click|photo|ছবি\s*তুল|ছবি\s*তোল|তুলুন|তোলো|ক্লিক|ক্যামেরা)/i.test(
        normalized
      ) &&
      !/(skip|no\s*photo|without|বাদ|ছাড়া|লাগবে\s*না)/i.test(normalized)
    ) {
      return {
        actions: [{ type: 'navigate', view: 'add_harvest' }],
        openCamera: true,
        triggerCameraCapture: true,
        nextFollowUp: followUp,
        pendingConfirmation: null,
        reply: lang === 'bn' ? 'ছবি তোলা হচ্ছে...' : 'Capturing photo...',
        engine: 'local',
      };
    }

    if (
      /(skip|no\s*photo|without\s*photo|বাদ\s*দিন|বাদ\s*দাও|ছবি\s*ছাড়া|ছবি\s*লাগবে\s*না|স্কিপ)/i.test(
        normalized
      )
    ) {
      return buildSellPhotoConfirmationPlan(followUp.draft, undefined, snapshot);
    }

    return {
      actions: [{ type: 'navigate', view: 'add_harvest' }],
      openCamera: true,
      nextFollowUp: followUp,
      pendingConfirmation: null,
      reply:
        lang === 'bn'
          ? 'ক্যামেরা থেকে ফসলের ছবি তুলুন ("ছবি তুলুন"), অথবা ছবি ছাড়াই এগোতে "বাদ দিন" বলুন।'
          : 'Capture a photo using the camera (say "take photo"), or say "skip" to continue without a photo.',
      engine: 'local',
    };
  }

  if (followUp.kind === 'sell_crop') {
    const bareRole: 'kg' | 'price' | undefined =
      followUp.missing.length === 1 && followUp.missing[0] === 'price'
        ? 'price'
        : followUp.missing.length === 1 && followUp.missing[0] === 'kg'
          ? 'kg'
          : undefined;
    const detectedProduce = detectProduce(transcript);
    const { kg, pricePerKg } = parseHarvestNumbers(transcript, bareRole);
    const schedule = parseVoiceSchedule(transcript);
    const customCrop =
      !followUp.draft.cropName && !detectedProduce
        ? extractCustomCropName(transcript)
        : undefined;

    if (
      !detectedProduce &&
      !customCrop &&
      kg === undefined &&
      pricePerKg === undefined &&
      !schedule
    ) {
      return null;
    }

    const nextDraft: SellCropDraft = {
      ...followUp.draft,
      productId: detectedProduce?.productId ?? followUp.draft.productId,
      cropName: detectedProduce?.name ?? customCrop ?? followUp.draft.cropName,
      cropNameBn:
        detectedProduce?.nameBn ?? customCrop ?? followUp.draft.cropNameBn,
      kg: kg ?? followUp.draft.kg,
      pricePerKg: pricePerKg ?? followUp.draft.pricePerKg,
      scheduleEn: schedule?.scheduleEn ?? followUp.draft.scheduleEn,
      scheduleBn: schedule?.scheduleBn ?? followUp.draft.scheduleBn,
    };

    const missing = getSellMissing(nextDraft);
    if (missing.length > 0) {
      return {
        actions: [],
        nextFollowUp: { kind: 'sell_crop', draft: nextDraft, missing },
        pendingConfirmation: null,
        reply: buildSellFollowUpPrompt(nextDraft, missing, lang),
        engine: 'local',
      };
    }

    if (!nextDraft.hasPhoto && !nextDraft.photoUri) {
      return {
        actions: [{ type: 'navigate', view: 'add_harvest' }],
        openCamera: true,
        nextFollowUp: { kind: 'capture_photo', draft: nextDraft },
        pendingConfirmation: null,
        reply: buildSellCameraPrompt(nextDraft, lang),
        engine: 'local',
      };
    }

    return buildSellPhotoConfirmationPlan(nextDraft, nextDraft.photoUri, snapshot);
  }

  if (followUp.kind === 'pick_order') {
    const normalized = normalizeDigits(transcript).trim().toLowerCase();
    const candidates = snapshot.orders.filter((o) =>
      followUp.candidateIds.includes(o.id)
    );
    const wantsAll = /(all|every|সব|সকল|সবগুলো)/i.test(normalized);
    const numMatch = normalized.match(/\b(\d+)\b/);
    const idxOrder =
      numMatch && Number(numMatch[1]) >= 1 && Number(numMatch[1]) <= candidates.length
        ? candidates[Number(numMatch[1]) - 1]
        : undefined;
    const shopOrder = candidates.find(
      (o) =>
        (o.shop && normalized.includes(o.shop.toLowerCase())) ||
        (o.shopBn && normalized.includes(o.shopBn.toLowerCase()))
    );
    const detected = detectProduce(transcript);
    const cropOrder = candidates.find(
      (o) =>
        (detected &&
          (o.productId === detected.productId ||
            o.crop.toLowerCase().includes(detected.name.toLowerCase()) ||
            o.cropBn.includes(detected.nameBn))) ||
        normalized.includes(o.crop.toLowerCase()) ||
        normalized.includes(o.cropBn.toLowerCase())
    );
    const chosen = shopOrder ?? cropOrder ?? idxOrder;

    if (!wantsAll && !chosen) {
      const listLines = candidates
        .map(
          (o, i) =>
            `${formatFarmerNumber(i + 1, lang)}. ${formatOrderSummaryLine(o, lang)}`
        )
        .join(', ');
      return {
        actions: [],
        nextFollowUp: followUp,
        pendingConfirmation: null,
        reply:
          lang === 'bn'
            ? `দয়া করে নম্বর বা ফসলের নাম বলুন (${listLines}) অথবা "সবগুলো" বলুন।`
            : `Please say the order number or crop (${listLines}), or say "all".`,
        engine: 'local',
      };
    }

    const actions: FarmerAgentAction[] = [];
    if (wantsAll) {
      actions.push({
        type: 'update_order_status',
        status: followUp.status,
        all: true,
      });
    } else if (chosen) {
      actions.push({
        type: 'update_order_status',
        status: followUp.status,
        orderId: chosen.id,
      });
    }
    if (followUp.alsoPrepare && followUp.status === 'accepted') {
      actions.push({
        type: 'mark_order_prepared',
        orderId: chosen?.id,
        scheduleEn: followUp.scheduleEn,
        scheduleBn: followUp.scheduleBn,
      });
    }
    if (followUp.alsoHandover && followUp.status === 'accepted') {
      actions.push({ type: 'complete_handover', orderId: chosen?.id });
    }

    const summary = buildConfirmationSummary(actions, snapshot);
    return {
      actions: [],
      nextFollowUp: null,
      pendingConfirmation: { summary, actions },
      reply: summary,
      engine: 'local',
    };
  }

  if (followUp.kind === 'rate_rider') {
    const normalized = normalizeDigits(transcript).trim();
    const match = normalized.match(/\b([1-5])\b/);
    if (!match) {
      return {
        actions: [],
        nextFollowUp: followUp,
        pendingConfirmation: null,
        reply:
          lang === 'bn'
            ? 'দয়া করে ১ থেকে ৫-এর মধ্যে একটি সংখ্যা বলুন (যেমন: ৫ স্টার)।'
            : 'Please give a rating number between 1 and 5 (for example, 5 stars).',
        engine: 'local',
      };
    }
    const rating = Number(match[1]);
    const rateAction: FarmerAgentAction = {
      type: 'rate_rider',
      rating,
      orderId: followUp.orderId,
    };
    const summary = buildConfirmationSummary([rateAction], snapshot);
    return {
      actions: [],
      nextFollowUp: null,
      pendingConfirmation: { summary, actions: [rateAction] },
      reply: summary,
      engine: 'local',
    };
  }

  return null;
}

function finalizeFreshPlan(
  rawActions: FarmerAgentAction[],
  rawReplyParts: string[],
  snapshot: FarmerAppSnapshot,
  engine: 'local' | 'gemini',
  explicitFollowUp?: PendingFollowUp | null,
  openCamera?: boolean
): AgentPlan {
  if (explicitFollowUp) {
    return {
      reply: rawReplyParts.join(' '),
      actions: rawActions.filter((a) => !isMutatingAction(a)),
      nextFollowUp: explicitFollowUp,
      pendingConfirmation: null,
      openCamera,
      engine,
    };
  }

  const mutating = rawActions.filter(isMutatingAction);
  const nonMutating = rawActions.filter((a) => !isMutatingAction(a));

  if (mutating.length > 0) {
    const summary = buildConfirmationSummary(mutating, snapshot);
    return {
      reply: summary,
      actions: nonMutating,
      nextFollowUp: null,
      pendingConfirmation: { summary, actions: mutating },
      engine,
    };
  }

  return {
    reply: rawReplyParts.join(' '),
    actions: nonMutating,
    nextFollowUp: null,
    pendingConfirmation: null,
    engine,
  };
}

function parseSingleClause(
  clause: string,
  snapshot: FarmerAppSnapshot
): {
  actions: FarmerAgentAction[];
  replyParts: string[];
  followUp?: PendingFollowUp;
  openCamera?: boolean;
} {
  const text = normalizeDigits(clause).trim();
  const lower = text.toLowerCase();
  const lang = snapshot.lang;
  const actions: FarmerAgentAction[] = [];
  const replyParts: string[] = [];

  if (!text) return { actions, replyParts };

  // 1. Language switch
  if (
    /(switch to english|speak english|in english|ইংরেজি|ইংলিশ|english\s*(?:language|mode|koro|করো|চালু))/i.test(
      lower
    )
  ) {
    actions.push({ type: 'change_language', lang: 'en' });
    replyParts.push('Switched to English. How can I help you?');
    return { actions, replyParts };
  }
  if (
    /(switch to bengali|switch to bangla|speak bangla|in bangla|বাংলায়|বাংলা\s*(?:করো|চালু|ভাষা)|bangla\s*(?:koro|mode))/i.test(
      lower
    )
  ) {
    actions.push({ type: 'change_language', lang: 'bn' });
    replyParts.push('ভাষা বাংলায় পরিবর্তন করা হয়েছে। বলুন কীভাবে সাহায্য করতে পারি?');
    return { actions, replyParts };
  }

  // 2. Sign out (confirmed)
  if (/(sign\s*out|log\s*out|সাইন\s*আউট|লগ\s*আউট|বের\s*হয়ে\s*যাও)/i.test(lower)) {
    actions.push({ type: 'sign_out' });
    return { actions, replyParts };
  }

  // 3. Rate rider / driver (ask follow-up if star count missing, else confirm)
  if (
    /(rate|review|star|স্টার|রেটিং|রিভিউ|মূল্যায়ন)/i.test(lower) &&
    /(driver|rider|delivery|ড্রাইভার|চালক|রাইডার)/i.test(lower)
  ) {
    const numMatch = lower.match(/\b([1-5])\b/);
    if (!numMatch) {
      return {
        actions: [{ type: 'navigate', view: 'orders', ordersTab: 'handover' }],
        replyParts: [
          lang === 'bn'
            ? 'চালককে ১ থেকে ৫-এর মধ্যে কত স্টার রেটিং দিতে চান?'
            : 'How many stars from 1 to 5 would you like to give the rider?',
        ],
        followUp: { kind: 'rate_rider' },
      };
    }
    actions.push({ type: 'rate_rider', rating: Number(numMatch[1]) });
    return { actions, replyParts };
  }

  // 4. Call driver / support (non-mutating external dial)
  if (
    /(call|phone|dial|ফোন|কল).*(driver|van|rider|ড্রাইভার|চালক|ভ্যান)|(driver|van|ড্রাইভার|চালক).*(call|phone|ফোন|কল)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'call_driver' });
    replyParts.push(
      lang === 'bn' ? 'পিকআপ চালককে কল করা হচ্ছে।' : 'Dialing pickup driver now.'
    );
    return { actions, replyParts };
  }

  if (
    /(call|phone|dial|talk|ফোন|কল|কথা).*(support|human|helpline|agent|সাপোর্ট|মানুষ|হেল্পলাইন)|(support|helpline|সাপোর্ট|হেল্পলাইন).*(call|phone|ফোন|কল)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'call_support' });
    replyParts.push(
      lang === 'bn'
        ? 'অঙ্কুর হেল্পলাইনে কল করা হচ্ছে।'
        : 'Calling the Ankur support team now.'
    );
    return { actions, replyParts };
  }

  // 5. Submit dispute (confirmed)
  if (
    /(dispute|complain|complaint|report deduction|wrong deduction|অভিযোগ|ডিসপিউট|আপত্তি|ভুল\s*কাটা)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'navigate', view: 'help' });
    actions.push({ type: 'submit_dispute', reason: text });
    return { actions, replyParts };
  }

  // 6. Remove harvest (confirmed)
  if (
    /(remove|delete|cancel|undo|মুছে|বাদ|বাতিল).*(harvest|listing|ফসল|লিস্ট)/i.test(
      lower
    )
  ) {
    const detected = detectProduce(text);
    actions.push({ type: 'remove_last_harvest', productId: detected?.productId });
    return { actions, replyParts };
  }

  // 7. Crop Selling (strict slot checking — ask follow-up for missing crop / kg / price)
  const detectedProduce = detectProduce(text);
  const { kg, pricePerKg } = parseHarvestNumbers(text);
  const schedule = parseVoiceSchedule(text);
  const isOrderIntent =
    /(order|অর্ডার|accept|decline|reject|skip|handover|crate|pack|প্যাক|ক্রেট|প্রস্তুত|হস্তান্তর|গ্রহণ|বাতিল)/i.test(
      lower
    );
  const isPriceQuery =
    /(rate|price|দাম|দর|বাজার\s*দর|কত\s*টাকা\s*কেজি)/i.test(lower) &&
    !/(sell|list|add|post|have|বিক্রি|লিস্ট|যোগ|আছে|তুলতে|তালিকা)/i.test(lower) &&
    kg === undefined;
  const customCrop =
    !detectedProduce && kg !== undefined ? extractCustomCropName(text) : undefined;

  if (
    !isOrderIntent &&
    !isPriceQuery &&
    (((detectedProduce || customCrop) &&
      (kg !== undefined ||
        /(sell|list|add|post|have|harvest|বিক্রি|লিস্ট|যোগ|আছে|ফসল|তালিকা)/i.test(
          lower
        ))) ||
      /(list\s+harvest|add\s+harvest|sell\s+crop|ফসল\s+বিক্রি|নতুন\s+ফসল\s+যোগ)/i.test(
        lower
      ))
  ) {
    const draft: SellCropDraft = {
      productId: detectedProduce?.productId ?? (customCrop ? 'tomato' : undefined),
      cropName: detectedProduce?.name ?? customCrop,
      cropNameBn: detectedProduce?.nameBn ?? customCrop,
      kg,
      pricePerKg,
      scheduleEn: schedule?.scheduleEn,
      scheduleBn: schedule?.scheduleBn,
      hasPhoto: /(photo|picture|ছবি)/i.test(lower),
    };
    const missing = getSellMissing(draft);
    if (missing.length > 0) {
      return {
        actions: [{ type: 'navigate', view: 'add_harvest' }],
        replyParts: [buildSellFollowUpPrompt(draft, missing, lang)],
        followUp: { kind: 'sell_crop', draft, missing },
      };
    }

    if (!draft.hasPhoto && !draft.photoUri) {
      return {
        actions: [{ type: 'navigate', view: 'add_harvest' }],
        replyParts: [buildSellCameraPrompt(draft, lang)],
        followUp: { kind: 'capture_photo', draft },
        openCamera: true,
      };
    }

    actions.push({ type: 'navigate', view: 'add_harvest' });
    actions.push({
      type: 'list_harvest',
      productId: draft.productId ?? 'tomato',
      cropName: draft.cropName,
      cropNameBn: draft.cropNameBn,
      kg: draft.kg!,
      pricePerKg: draft.pricePerKg!,
      scheduleEn: draft.scheduleEn,
      scheduleBn: draft.scheduleBn,
      hasPhoto: draft.hasPhoto,
    });
    return { actions, replyParts };
  }

  // 8. End-to-End Order Lifecycle (disambiguate when multiple orders exist, else confirm)
  const wantsAccept =
    /(accept|confirm|approve|take|গ্রহণ|নিবো|নিচ্ছি|এক্সেপ্ট|রাজি)/i.test(lower);
  const wantsPrepare =
    /(crate|crates|pack|packed|prepared|ready|ক্রেট|প্যাক|প্রস্তুত|রেডি)/i.test(lower);
  const wantsHandover =
    /(handover|hand\s*over|gave\s*to\s*driver|হ্যান্ডওভার|হস্তান্তর|বুঝিয়ে|ভ্যানে\s*তুলে|ড্রাইভারকে\s*দিয়েছি)/i.test(
      lower
    );

  const wantsAll = /(all|every|সব|সকল|সবগুলো)/i.test(lower);
  const indexMatch = lower.match(/(?:order|অর্ডার)\s*#?\s*(\d+)\b/i);
  const indexOrder = indexMatch
    ? snapshot.orders[Number(indexMatch[1]) - 1]
    : undefined;
  const shopMatchedOrder = snapshot.orders.find(
    (o) =>
      (o.shop && lower.includes(o.shop.toLowerCase())) ||
      (o.shopBn && lower.includes(o.shopBn.toLowerCase()))
  );
  const cropMatchedOrder = detectedProduce
    ? snapshot.orders.find(
        (o) =>
          o.productId === detectedProduce.productId ||
          o.crop.toLowerCase().includes(detectedProduce.name.toLowerCase()) ||
          o.cropBn.includes(detectedProduce.nameBn)
      )
    : undefined;
  const matchedOrderId =
    shopMatchedOrder?.id ?? indexOrder?.id ?? cropMatchedOrder?.id;

  if (wantsAccept || wantsPrepare || wantsHandover) {
    const onlyOpenTab =
      /(open|show|go|দেখাও|যাও)/i.test(lower) &&
      !wantsAccept &&
      !/(mark|done|complete|confirm|ready|packed|করেছি|হয়েছে|করো|দাও|সম্পন্ন|নিশ্চিত|রেডি)/i.test(
        lower
      );

    if (onlyOpenTab) {
      const tab: OrdersSubTab = wantsHandover
        ? 'handover'
        : wantsPrepare
          ? 'prepare'
          : 'new';
      actions.push({ type: 'navigate', view: 'orders', ordersTab: tab });
      replyParts.push(
        lang === 'bn' ? 'অর্ডার ট্যাব খোলা হয়েছে।' : 'Opened requested orders tab.'
      );
      return { actions, replyParts };
    }

    const pendingOrders = snapshot.orders.filter((o) => o.status === 'pending');

    if (wantsAccept) {
      if (wantsAll) {
        if (pendingOrders.length === 0) {
          actions.push({ type: 'navigate', view: 'orders', ordersTab: 'all' });
          replyParts.push(
            lang === 'bn' ? 'এখন কোনো পেন্ডিং অর্ডার নেই।' : 'No pending orders right now.'
          );
          return { actions, replyParts };
        }
        actions.push({ type: 'navigate', view: 'orders', ordersTab: 'all' });
        actions.push({ type: 'update_order_status', status: 'accepted', all: true });
      } else if (!matchedOrderId && pendingOrders.length > 1) {
        const listLines = pendingOrders
          .slice(0, 4)
          .map(
            (o, i) =>
              `${formatFarmerNumber(i + 1, lang)}. ${formatOrderSummaryLine(o, lang)}`
          )
          .join('; ');
        return {
          actions: [{ type: 'navigate', view: 'orders', ordersTab: 'all' }],
          replyParts: [
            lang === 'bn'
              ? `আপনার ${formatFarmerNumber(pendingOrders.length, 'bn')}টি নতুন অর্ডার আছে (${listLines})। কোনটি গ্রহণ করবেন?`
              : `You have ${pendingOrders.length} pending orders (${listLines}). Which one would you like to accept, or all?`,
          ],
          followUp: {
            kind: 'pick_order',
            status: 'accepted',
            alsoPrepare: wantsPrepare,
            alsoHandover: wantsHandover,
            scheduleEn: schedule?.scheduleEn,
            scheduleBn: schedule?.scheduleBn,
            candidateIds: pendingOrders.map((o) => o.id),
          },
        };
      } else {
        const target =
          snapshot.orders.find((o) => o.id === matchedOrderId) ?? pendingOrders[0];
        if (!target) {
          actions.push({ type: 'navigate', view: 'orders', ordersTab: 'all' });
          replyParts.push(
            lang === 'bn' ? 'এখন কোনো পেন্ডিং অর্ডার নেই।' : 'No pending orders right now.'
          );
          return { actions, replyParts };
        }
        actions.push({ type: 'navigate', view: 'orders', ordersTab: 'new' });
        actions.push({
          type: 'update_order_status',
          status: 'accepted',
          orderId: target.id,
        });
      }
    }

    if (wantsPrepare) {
      actions.push({
        type: 'navigate',
        view: 'orders',
        ordersTab: wantsHandover ? 'handover' : 'prepare',
      });
      actions.push({
        type: 'mark_order_prepared',
        orderId: matchedOrderId,
        scheduleEn: schedule?.scheduleEn,
        scheduleBn: schedule?.scheduleBn,
      });
    }

    if (wantsHandover) {
      actions.push({ type: 'navigate', view: 'orders', ordersTab: 'handover' });
      actions.push({ type: 'complete_handover', orderId: matchedOrderId });
    }

    return { actions, replyParts };
  }

  if (/(decline|reject|skip|cancel|বাতিল|বাদ\s*দাও|নিবো\s*না|না\s*করে|স্কিপ)/i.test(lower)) {
    const pendingOrders = snapshot.orders.filter((o) => o.status === 'pending');
    if (wantsAll) {
      actions.push({ type: 'update_order_status', status: 'rejected', all: true });
      return { actions, replyParts };
    }
    if (!matchedOrderId && pendingOrders.length > 1) {
      const listLines = pendingOrders
        .slice(0, 4)
        .map(
          (o, i) =>
            `${formatFarmerNumber(i + 1, lang)}. ${formatOrderSummaryLine(o, lang)}`
        )
        .join('; ');
      return {
        actions: [{ type: 'navigate', view: 'orders', ordersTab: 'all' }],
        replyParts: [
          lang === 'bn'
            ? `কোন অর্ডারটি বাতিল করতে চান? (${listLines})`
            : `Which order would you like to decline? (${listLines})`,
        ],
        followUp: {
          kind: 'pick_order',
          status: 'rejected',
          candidateIds: pendingOrders.map((o) => o.id),
        },
      };
    }

    if (matchedOrderId || detectedProduce) {
      actions.push({
        type: 'update_order_status',
        status: 'rejected',
        orderId: matchedOrderId,
        crop: matchedOrderId ? undefined : detectedProduce?.productId,
      });
      return { actions, replyParts };
    }

    actions.push({ type: 'decline_featured_order' });
    return { actions, replyParts };
  }

  if (/(undo|restore|reset|ফিরিয়ে\s*আনো|আগের\s*অবস্থায়)/i.test(lower)) {
    if (wantsAll) {
      actions.push({ type: 'update_order_status', status: 'pending', all: true });
      return { actions, replyParts };
    }
    if (matchedOrderId || detectedProduce) {
      actions.push({
        type: 'update_order_status',
        status: 'pending',
        orderId: matchedOrderId,
        crop: matchedOrderId ? undefined : detectedProduce?.productId,
      });
      return { actions, replyParts };
    }
    actions.push({ type: 'undo_featured_order' });
    return { actions, replyParts };
  }

  // 9. Market rates
  if (/(market|rate|price|বাজার|দাম|দর)/i.test(lower)) {
    actions.push({ type: 'read_market_rates', productId: detectedProduce?.productId });
    replyParts.push(buildMarketRateSpeech(lang, detectedProduce?.productId));
    return { actions, replyParts };
  }

  // 10. Money, Weekly income, Deduction explanation
  if (
    /(money|payment|payout|income|profit|earning|deduct|cut|damage|টাকা|আয়|লাভ|পেমেন্ট|হিসাব|কাটা|নষ্ট|ক্ষতি)/i.test(
      lower
    )
  ) {
    const wantsWeek = /(week|weekly|সপ্তাহ|সাপ্তাহিক|মোট\s*লাভ|profit)/i.test(lower);
    const wantsDamage = /(deduct|cut|damage|why|less|কাটা|কম|নষ্ট|ছবি)/i.test(lower);
    const tab: MoneyTab = wantsWeek ? 'week' : 'order';
    actions.push({ type: 'show_money', tab, showDamagePhoto: wantsDamage });

    const acceptedOrders = snapshot.orders.filter((o) => o.status === 'accepted');
    const totalEarned = acceptedOrders.reduce((sum, o) => sum + o.payout, 0);
    const latestOrder = acceptedOrders[0];

    if (wantsWeek) {
      replyParts.push(
        lang === 'bn'
          ? `এই সপ্তাহে নিশ্চিত করা ${formatFarmerNumber(acceptedOrders.length, 'bn')}টি অর্ডার থেকে আপনার মোট আয় ${formatFarmerCurrency(totalEarned, 'bn')}।`
          : `You earned ${formatFarmerCurrency(totalEarned, 'en')} across ${acceptedOrders.length} accepted orders.`
      );
    } else if (latestOrder) {
      replyParts.push(
        lang === 'bn'
          ? `সর্বশেষ ${latestOrder.cropBn} অর্ডারের পেমেন্ট ${formatFarmerCurrency(latestOrder.payout, 'bn')}।`
          : `Latest ${latestOrder.crop} order payout is ${formatFarmerCurrency(latestOrder.payout, 'en')}.`
      );
    } else {
      replyParts.push(
        lang === 'bn' ? 'এখনো কোনো নিশ্চিত অর্ডার নেই।' : 'No accepted orders yet.'
      );
    }
    return { actions, replyParts };
  }

  // 11. Daily Summary / Next Task
  if (
    /(summary|status|overview|next\s*task|what\s*next|how\s*many\s*order|সারসংক্ষেপ|অবস্থা|পরের\s*কাজ|কয়টা\s*অর্ডার|আজকের\s*কাজ)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'read_summary' });
    replyParts.push(buildStatusSummarySpeech(snapshot));
    return { actions, replyParts };
  }

  // 12. General Navigation
  if (/(order|অর্ডার)/i.test(lower)) {
    const tab = /(prepare|প্রস্তুত)/i.test(lower)
      ? 'prepare'
      : /(handover|হস্তান্তর)/i.test(lower)
        ? 'handover'
        : /(all|সব|list|তালিকা)/i.test(lower)
          ? 'all'
          : 'new';
    actions.push({ type: 'navigate', view: 'orders', ordersTab: tab });
    replyParts.push(lang === 'bn' ? 'অর্ডার দেখানো হচ্ছে।' : 'Showing your orders.');
    return { actions, replyParts };
  }

  if (/(home|বাড়ি|হোম|মূল\s*পাতা)/i.test(lower)) {
    actions.push({ type: 'navigate', view: 'home' });
    replyParts.push(lang === 'bn' ? 'হোম স্ক্রিন খোলা হয়েছে।' : 'Opened Home.');
    return { actions, replyParts };
  }

  if (/(help|সাহায্য|হেল্প|সহায়তা)/i.test(lower)) {
    actions.push({ type: 'navigate', view: 'help' });
    replyParts.push(lang === 'bn' ? 'সাহায্য স্ক্রিন খোলা হয়েছে।' : 'Opened Help.');
    return { actions, replyParts };
  }

  if (/(sell|harvest|crop|ফসল|বিক্রি)/i.test(lower)) {
    const missing: ('crop' | 'kg' | 'price')[] = ['crop', 'kg', 'price'];
    return {
      actions: [{ type: 'navigate', view: 'add_harvest' }],
      replyParts: [buildSellFollowUpPrompt({}, missing, lang)],
      followUp: { kind: 'sell_crop', draft: {}, missing },
    };
  }

  return { actions, replyParts };
}

export function planWithLocalAgent(
  transcript: string,
  snapshot: FarmerAppSnapshot
): AgentPlan {
  const cleaned = transcript.trim();
  if (!cleaned) {
    return {
      reply:
        snapshot.lang === 'bn'
          ? 'কিছু শোনা যায়নি। আবার বলুন কী করতে চান।'
          : 'I did not catch that. Tell me what you want to do.',
      actions: [],
      nextFollowUp: snapshot.pendingFollowUp ?? null,
      pendingConfirmation: snapshot.pendingConfirmation ?? null,
      engine: 'local',
    };
  }

  const confirmedOrEdited = handlePendingConfirmationTurn(cleaned, snapshot);
  if (confirmedOrEdited) return confirmedOrEdited;

  const followUpHandled = handlePendingFollowUpTurn(cleaned, snapshot);
  if (followUpHandled) return followUpHandled;

  const clauses = cleaned
    .split(/\s*(?:\band\b|\bthen\b|তারপর|এবং|এরপর|ও\s+(?=(?:প্রস্তুত|হস্তান্তর))|,|;)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const combinedActions: FarmerAgentAction[] = [];
  const combinedReplies: string[] = [];
  let explicitFollowUp: PendingFollowUp | undefined;
  let shouldOpenCamera = false;

  for (const clause of clauses) {
    const { actions, replyParts, followUp, openCamera } = parseSingleClause(
      clause,
      snapshot
    );
    combinedActions.push(...actions);
    combinedReplies.push(...replyParts);
    if (followUp) explicitFollowUp = followUp;
    if (openCamera) shouldOpenCamera = true;
  }

  if (combinedActions.length === 0 && !explicitFollowUp && clauses.length > 1) {
    const full = parseSingleClause(cleaned, snapshot);
    combinedActions.push(...full.actions);
    combinedReplies.push(...full.replyParts);
    if (full.followUp) explicitFollowUp = full.followUp;
    if (full.openCamera) shouldOpenCamera = true;
  }

  if (combinedActions.length === 0 && !explicitFollowUp) {
    const fallback =
      snapshot.lang === 'bn'
        ? 'বলতে পারেন: "৫০ কেজি আলু ৪০ টাকা দরে বিক্রি করো", "অর্ডার গ্রহণ ও প্রস্তুত করো", বা "হস্তান্তর সম্পন্ন করো"।'
        : 'Try: "Sell 50 kg potato at 40 taka", "Accept and prepare order", or "Complete handover".';
    return {
      reply: fallback,
      actions: [],
      nextFollowUp: null,
      pendingConfirmation: null,
      engine: 'local',
    };
  }

  return finalizeFreshPlan(
    combinedActions,
    combinedReplies,
    snapshot,
    'local',
    explicitFollowUp,
    shouldOpenCamera
  );
}

const FARMER_TOOL_DECLARATIONS: GeminiFunctionDeclaration[] = [
  {
    name: 'get_app_state',
    description:
      'Inspect the current screen, tabs, farmer profile, and summary counts of orders and listed harvests.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_orders',
    description:
      'Fetch the farmer orders with full details (id, crop, kg, payout, shop, status, pickupTime, driver).',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: {
          type: 'STRING',
          enum: ['pending', 'accepted', 'rejected', 'all'],
          description: 'Filter orders by status, or "all" for every order.',
        },
      },
    },
  },
  {
    name: 'get_harvests',
    description:
      'Fetch all crops/harvests the farmer has currently listed for sale.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_market_catalog',
    description:
      'Search supported produce items and reference market prices (৳/kg).',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'Optional crop name in English or Bengali to filter.',
        },
      },
    },
  },
  {
    name: 'get_earnings_and_reviews',
    description:
      'Get total expected earnings from accepted orders, pending payout, and active money tab.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'navigate_screen',
    description:
      'Navigate the farmer app to a specific screen or sub-tab so the farmer can see the relevant view.',
    parameters: {
      type: 'OBJECT',
      properties: {
        view: {
          type: 'STRING',
          enum: ['home', 'add_harvest', 'orders', 'money', 'help'],
        },
        ordersTab: {
          type: 'STRING',
          enum: ['new', 'prepare', 'handover', 'all'],
        },
        moneyTab: {
          type: 'STRING',
          enum: ['order', 'week'],
        },
      },
      required: ['view'],
    },
  },
  {
    name: 'open_camera',
    description:
      'Open the product camera on the add_harvest screen so the farmer can capture a photo of their crop.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'capture_camera_photo',
    description:
      'Trigger the shutter to capture a photo when the product camera is already open.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'change_language',
    description: 'Switch the app UI and voice language between Bengali and English.',
    parameters: {
      type: 'OBJECT',
      properties: {
        lang: { type: 'STRING', enum: ['bn', 'en'] },
      },
      required: ['lang'],
    },
  },
  {
    name: 'call_contact',
    description: 'Initiate a phone call to the delivery driver or farmer support helpline.',
    parameters: {
      type: 'OBJECT',
      properties: {
        target: { type: 'STRING', enum: ['driver', 'support'] },
      },
      required: ['target'],
    },
  },
  {
    name: 'ask_user_followup',
    description:
      'Ask the farmer a concise clarifying question when required information (crop, kg, pricePerKg, or which order) is missing or ambiguous.',
    parameters: {
      type: 'OBJECT',
      properties: {
        question: {
          type: 'STRING',
          description: 'The follow-up question in the farmer’s active language.',
        },
        followUpKind: {
          type: 'STRING',
          enum: ['sell_crop', 'pick_order', 'rate_rider', 'general'],
        },
        crop: { type: 'STRING' },
        kg: { type: 'NUMBER' },
        pricePerKg: { type: 'NUMBER' },
        orderStatus: {
          type: 'STRING',
          enum: ['accepted', 'rejected', 'pending'],
        },
      },
      required: ['question'],
    },
  },
  {
    name: 'list_harvest',
    description:
      'Queue a new crop listing for sale. Requires crop name, kg quantity, and pricePerKg (explicitly stated by the farmer). Will prompt for missing fields or product photo if absent.',
    parameters: {
      type: 'OBJECT',
      properties: {
        crop: { type: 'STRING', description: 'Crop name in English or Bengali.' },
        kg: { type: 'NUMBER', description: 'Quantity in kilograms.' },
        pricePerKg: { type: 'NUMBER', description: 'Price per kg in BDT (৳).' },
        scheduleText: {
          type: 'STRING',
          description: 'Optional availability time like "tomorrow morning" or "কাল সকাল".',
        },
        hasPhoto: {
          type: 'BOOLEAN',
          description: 'True only if the farmer already captured or skipped the photo.',
        },
      },
      required: ['crop'],
    },
  },
  {
    name: 'delete_harvest',
    description: 'Queue removal of the most recently listed harvest (optionally matching productId).',
    parameters: {
      type: 'OBJECT',
      properties: {
        productId: { type: 'STRING' },
      },
    },
  },
  {
    name: 'update_order_status',
    description: 'Queue accepting, rejecting, or resetting an order (or all matching orders).',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING', enum: ['accepted', 'rejected', 'pending'] },
        orderId: { type: 'STRING' },
        crop: { type: 'STRING' },
        all: { type: 'BOOLEAN' },
      },
      required: ['status'],
    },
  },
  {
    name: 'prepare_order',
    description: 'Queue marking an accepted order as packed and ready for pickup.',
    parameters: {
      type: 'OBJECT',
      properties: {
        orderId: { type: 'STRING' },
        scheduleText: { type: 'STRING' },
      },
    },
  },
  {
    name: 'complete_handover',
    description: 'Queue completing the handover of a prepared order to the delivery rider.',
    parameters: {
      type: 'OBJECT',
      properties: {
        orderId: { type: 'STRING' },
      },
    },
  },
  {
    name: 'rate_rider',
    description: 'Queue submitting a 1-5 star rating and optional comment for the delivery rider.',
    parameters: {
      type: 'OBJECT',
      properties: {
        rating: { type: 'INTEGER' },
        comment: { type: 'STRING' },
        orderId: { type: 'STRING' },
      },
      required: ['rating'],
    },
  },
  {
    name: 'submit_dispute',
    description: 'Queue submitting a quality or payment dispute report to support.',
    parameters: {
      type: 'OBJECT',
      properties: {
        reason: { type: 'STRING' },
      },
    },
  },
  {
    name: 'sign_out',
    description: 'Queue signing the farmer out of the app.',
    parameters: { type: 'OBJECT', properties: {} },
  },
];

export function isGeminiConfigured(): boolean {
  return isGeminiTransportAvailable(process.env.EXPO_PUBLIC_GEMINI_API_KEY);
}

function resolveCropFromArgs(rawCrop: string): {
  productId: ProductId;
  cropName: string;
  cropNameBn: string;
} {
  const detected = detectProduce(rawCrop);
  if (detected) {
    return {
      productId: detected.productId,
      cropName: detected.name,
      cropNameBn: detected.nameBn,
    };
  }
  const custom = extractCustomCropName(rawCrop) || rawCrop.trim() || 'Produce';
  return {
    productId: 'tomato',
    cropName: custom,
    cropNameBn: custom,
  };
}

async function planWithGeminiAgentLoop(
  transcript: string,
  snapshot: FarmerAppSnapshot
): Promise<AgentPlan | null> {
  const apiKey = (process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '').trim();
  if (!isGeminiTransportAvailable(apiKey)) {
    return null;
  }

  const nonMutatingActions: FarmerAgentAction[] = [];
  const pendingMutatingActions: FarmerAgentAction[] = [];
  let nextFollowUp: PendingFollowUp | null = null;
  let openCamera = false;
  let triggerCameraCapture = false;

  const langLabel = snapshot.lang === 'bn' ? 'Bengali (বাংলা)' : 'English';
  const systemInstruction = `You are the Ankur Farmer AI Voice Agent helping farmers in Bangladesh run their entire farm-to-shop workflow by voice.
You have tools to inspect live app state, orders, harvests, market rates, and earnings, navigate screens, open/trigger the camera, ask clarifying follow-ups, and queue state-changing actions.

RULES:
1. Always inspect live data using tools (get_orders, get_harvests, get_market_catalog, get_earnings_and_reviews, get_app_state) whenever you need real numbers or order details instead of guessing. You may chain multiple tool calls across turns.
2. NEVER invent or guess crop name, kg quantity, or pricePerKg when selling a crop. Only pass kg or pricePerKg to list_harvest if the farmer explicitly stated them in this conversation. If any of crop, kg, or pricePerKg is missing, call list_harvest with what you have OR call ask_user_followup so the app asks only for missing details.
3. For any state-changing action (list_harvest, delete_harvest, update_order_status, prepare_order, complete_handover, rate_rider, submit_dispute, sign_out), call the corresponding tool — the app automatically gates them behind explicit confirmation with the farmer.
4. Keep your final spoken reply concise, warm, and strictly in ${langLabel}.`;

  const contents: GeminiContent[] = [];
  const historyTurns = (snapshot.recentTurns ?? []).slice(0, 4).reverse();
  for (const turn of historyTurns) {
    if (turn.transcript.trim()) {
      contents.push({ role: 'user', parts: [{ text: turn.transcript.trim() }] });
    }
    if (turn.reply.trim()) {
      contents.push({ role: 'model', parts: [{ text: turn.reply.trim() }] });
    }
  }
  contents.push({ role: 'user', parts: [{ text: transcript }] });

  const executeTool = (
    name: string,
    args: Record<string, unknown>
  ): GeminiToolExecutionResult => {
    switch (name) {
      case 'get_app_state': {
        return {
          response: {
            farmerName: snapshot.farmerName,
            lang: snapshot.lang,
            view: snapshot.view,
            ordersTab: snapshot.ordersTab,
            moneyTab: snapshot.moneyTab,
            orderPrepared: snapshot.orderPrepared,
            handoverDone: snapshot.handoverDone,
            disputeSubmitted: snapshot.disputeSubmitted,
            pendingOrdersCount: snapshot.orders.filter((o) => o.status === 'pending').length,
            acceptedOrdersCount: snapshot.orders.filter((o) => o.status === 'accepted').length,
            listedHarvestsCount: snapshot.listedHarvests.length,
          },
        };
      }

      case 'get_orders': {
        const statusFilter =
          typeof args.status === 'string' ? args.status : 'all';
        const filtered =
          statusFilter === 'all'
            ? snapshot.orders
            : snapshot.orders.filter((o) => o.status === statusFilter);
        return {
          response: {
            count: filtered.length,
            orders: filtered.map((o) => ({
              id: o.id,
              productId: o.productId,
              crop: o.crop,
              cropBn: o.cropBn,
              kg: o.kg,
              payout: o.payout,
              shop: o.shop,
              shopBn: o.shopBn,
              status: o.status,
              time: o.time,
              timeBn: o.timeBn,
            })),
          },
        };
      }

      case 'get_harvests': {
        return {
          response: {
            count: snapshot.listedHarvests.length,
            harvests: snapshot.listedHarvests.map((h) => ({
              id: h.id,
              productId: h.productId,
              crop: h.crop,
              cropBn: h.cropBn,
              kg: h.kg,
              pricePerKg: h.pricePerKg,
              listedAt: h.listedAt,
              hasPhoto: Boolean(h.hasPhoto || h.photoUri),
            })),
          },
        };
      }

      case 'get_market_catalog': {
        const query =
          typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
        const items = BUYER_PRODUCE_CATALOG.filter(
          (item) =>
            !query ||
            item.name.toLowerCase().includes(query) ||
            item.nameBn.includes(query) ||
            item.productId.toLowerCase().includes(query)
        ).map((item) => ({
          productId: item.productId,
          name: item.name,
          nameBn: item.nameBn,
          referencePricePerKg: getProductInfo(item.productId).pricePerKg,
        }));
        return { response: { items: items.slice(0, 12) } };
      }

      case 'get_earnings_and_reviews': {
        const acceptedTotal = snapshot.orders
          .filter((o) => o.status === 'accepted')
          .reduce((sum, o) => sum + o.payout, 0);
        const pendingTotal = snapshot.orders
          .filter((o) => o.status === 'pending')
          .reduce((sum, o) => sum + o.payout, 0);
        return {
          response: {
            acceptedEarningsBdt: acceptedTotal,
            pendingPotentialBdt: pendingTotal,
            acceptedOrdersCount: snapshot.orders.filter((o) => o.status === 'accepted').length,
            moneyTab: snapshot.moneyTab,
          },
        };
      }

      case 'navigate_screen': {
        const rawView = typeof args.view === 'string' ? args.view : 'home';
        const allowedViews: Exclude<FarmerView, 'register'>[] = [
          'home',
          'add_harvest',
          'orders',
          'money',
          'help',
        ];
        const view = allowedViews.includes(rawView as Exclude<FarmerView, 'register'>)
          ? (rawView as Exclude<FarmerView, 'register'>)
          : 'home';
        const ordersTab =
          typeof args.ordersTab === 'string'
            ? (args.ordersTab as OrdersSubTab)
            : undefined;
        const moneyTab =
          typeof args.moneyTab === 'string'
            ? (args.moneyTab as MoneyTab)
            : undefined;
        nonMutatingActions.push({
          type: 'navigate',
          view,
          ordersTab,
          moneyTab,
        });
        return { response: { ok: true, navigatedTo: view, ordersTab, moneyTab } };
      }

      case 'open_camera': {
        openCamera = true;
        nonMutatingActions.push({ type: 'navigate', view: 'add_harvest' });
        return { response: { ok: true, cameraOpened: true } };
      }

      case 'capture_camera_photo': {
        triggerCameraCapture = true;
        return { response: { ok: true, shutterTriggered: true } };
      }

      case 'change_language': {
        const nextLang: Language = args.lang === 'en' ? 'en' : 'bn';
        nonMutatingActions.push({ type: 'change_language', lang: nextLang });
        return { response: { ok: true, lang: nextLang } };
      }

      case 'call_contact': {
        const target = args.target === 'support' ? 'support' : 'driver';
        nonMutatingActions.push({
          type: target === 'support' ? 'call_support' : 'call_driver',
        });
        return { response: { ok: true, calling: target } };
      }

      case 'ask_user_followup': {
        const question =
          typeof args.question === 'string' && args.question.trim()
            ? args.question.trim()
            : snapshot.lang === 'bn'
            ? 'অনুগ্রহ করে বিস্তারিত বলুন।'
            : 'Please share the missing details.';
        const kind = typeof args.followUpKind === 'string' ? args.followUpKind : 'general';
        if (kind === 'sell_crop') {
          const resolved =
            typeof args.crop === 'string' && args.crop.trim()
              ? resolveCropFromArgs(args.crop)
              : undefined;
          const draft: SellCropDraft = {
            productId: resolved?.productId,
            cropName: resolved?.cropName,
            cropNameBn: resolved?.cropNameBn,
            kg: typeof args.kg === 'number' && args.kg > 0 ? args.kg : undefined,
            pricePerKg:
              typeof args.pricePerKg === 'number' && args.pricePerKg > 0
                ? args.pricePerKg
                : undefined,
          };
          const missing = getSellMissing(draft);
          nextFollowUp = { kind: 'sell_crop', draft, missing };
          nonMutatingActions.push({ type: 'navigate', view: 'add_harvest' });
        } else if (kind === 'pick_order') {
          const orderStatus: OrderStatus =
            args.orderStatus === 'rejected' || args.orderStatus === 'pending'
              ? args.orderStatus
              : 'accepted';
          const candidates = snapshot.orders
            .filter((o) => o.status === 'pending')
            .map((o) => o.id);
          if (candidates.length > 0) {
            nextFollowUp = {
              kind: 'pick_order',
              status: orderStatus,
              candidateIds: candidates,
            };
          }
        } else if (kind === 'rate_rider') {
          nextFollowUp = { kind: 'rate_rider' };
        }
        return {
          response: { ok: true, asked: question },
          halt: true,
          haltReply: question,
        };
      }

      case 'list_harvest': {
        const rawCrop = typeof args.crop === 'string' ? args.crop.trim() : '';
        const resolved = rawCrop ? resolveCropFromArgs(rawCrop) : undefined;
        const parsedNums = parseHarvestNumbers(transcript);
        const kg =
          typeof args.kg === 'number' && args.kg > 0
            ? args.kg
            : parsedNums.kg;
        const pricePerKg =
          typeof args.pricePerKg === 'number' && args.pricePerKg > 0
            ? args.pricePerKg
            : parsedNums.pricePerKg;
        const scheduleObj =
          typeof args.scheduleText === 'string' && args.scheduleText.trim()
            ? parseVoiceSchedule(args.scheduleText)
            : parseVoiceSchedule(transcript);
        const draft: SellCropDraft = {
          productId: resolved?.productId,
          cropName: resolved?.cropName,
          cropNameBn: resolved?.cropNameBn,
          kg,
          pricePerKg,
          scheduleEn: scheduleObj?.scheduleEn,
          scheduleBn: scheduleObj?.scheduleBn,
          hasPhoto: Boolean(args.hasPhoto),
        };
        const missing = getSellMissing(draft);
        if (missing.length > 0) {
          nextFollowUp = { kind: 'sell_crop', draft, missing };
          nonMutatingActions.push({ type: 'navigate', view: 'add_harvest' });
          const prompt = buildSellFollowUpPrompt(draft, missing, snapshot.lang);
          return {
            response: { ok: false, missing },
            halt: true,
            haltReply: prompt,
          };
        }
        if (!draft.hasPhoto && !draft.photoUri) {
          openCamera = true;
          nextFollowUp = { kind: 'capture_photo', draft };
          nonMutatingActions.push({ type: 'navigate', view: 'add_harvest' });
          const cameraPrompt = buildSellCameraPrompt(draft, snapshot.lang);
          return {
            response: { ok: false, needsPhoto: true },
            halt: true,
            haltReply: cameraPrompt,
          };
        }
        pendingMutatingActions.push({
          type: 'list_harvest',
          productId: draft.productId ?? 'tomato',
          cropName: draft.cropName,
          cropNameBn: draft.cropNameBn,
          kg: draft.kg ?? 0,
          pricePerKg: draft.pricePerKg ?? 0,
          scheduleEn: draft.scheduleEn,
          scheduleBn: draft.scheduleBn,
          hasPhoto: true,
        });
        return {
          response: {
            status: 'queued_for_confirmation',
            crop: draft.cropName,
            kg: draft.kg,
            pricePerKg: draft.pricePerKg,
          },
        };
      }

      case 'delete_harvest': {
        const productId =
          typeof args.productId === 'string'
            ? (args.productId as ProductId)
            : undefined;
        pendingMutatingActions.push({ type: 'remove_last_harvest', productId });
        return { response: { status: 'queued_for_confirmation' } };
      }

      case 'update_order_status': {
        const status: OrderStatus =
          args.status === 'rejected' || args.status === 'pending'
            ? args.status
            : 'accepted';
        const orderId =
          typeof args.orderId === 'string' ? args.orderId : undefined;
        const rawCrop = typeof args.crop === 'string' ? args.crop : undefined;
        const detectedCrop = rawCrop ? detectProduce(rawCrop)?.productId : undefined;
        const all = Boolean(args.all);

        const pendingOrders = snapshot.orders.filter((o) => o.status === 'pending');
        if (!orderId && !detectedCrop && !all && pendingOrders.length > 1) {
          nextFollowUp = {
            kind: 'pick_order',
            status,
            candidateIds: pendingOrders.map((o) => o.id),
          };
          const pickPrompt =
            snapshot.lang === 'bn'
              ? `আপনার ${formatFarmerNumber(pendingOrders.length, 'bn')}টি নতুন অর্ডার আছে। কোন অর্ডারটি ${status === 'accepted' ? 'গ্রহণ' : 'বাতিল'} করতে চান, নাকি সবগুলো?`
              : `You have ${pendingOrders.length} pending orders. Which one should I ${status === 'accepted' ? 'accept' : 'reject'}, or all of them?`;
          return {
            response: { ok: false, ambiguousOrders: pendingOrders.map((o) => o.id) },
            halt: true,
            haltReply: pickPrompt,
          };
        }

        pendingMutatingActions.push({
          type: 'update_order_status',
          status,
          orderId,
          crop: detectedCrop,
          all,
        });
        return {
          response: { status: 'queued_for_confirmation', orderStatus: status, orderId, all },
        };
      }

      case 'prepare_order': {
        const orderId =
          typeof args.orderId === 'string' ? args.orderId : undefined;
        const scheduleObj =
          typeof args.scheduleText === 'string'
            ? parseVoiceSchedule(args.scheduleText)
            : null;
        pendingMutatingActions.push({
          type: 'mark_order_prepared',
          orderId,
          scheduleEn: scheduleObj?.scheduleEn,
          scheduleBn: scheduleObj?.scheduleBn,
        });
        return { response: { status: 'queued_for_confirmation', orderId } };
      }

      case 'complete_handover': {
        const orderId =
          typeof args.orderId === 'string' ? args.orderId : undefined;
        pendingMutatingActions.push({ type: 'complete_handover', orderId });
        return { response: { status: 'queued_for_confirmation', orderId } };
      }

      case 'rate_rider': {
        const rawRating = typeof args.rating === 'number' ? Math.round(args.rating) : 5;
        const rating = Math.min(5, Math.max(1, rawRating));
        const comment = typeof args.comment === 'string' ? args.comment : undefined;
        const orderId = typeof args.orderId === 'string' ? args.orderId : undefined;
        pendingMutatingActions.push({
          type: 'rate_rider',
          rating,
          comment,
          orderId,
        });
        return { response: { status: 'queued_for_confirmation', rating } };
      }

      case 'submit_dispute': {
        const reason = typeof args.reason === 'string' ? args.reason : undefined;
        pendingMutatingActions.push({ type: 'submit_dispute', reason });
        return { response: { status: 'queued_for_confirmation', reason } };
      }

      case 'sign_out': {
        pendingMutatingActions.push({ type: 'sign_out' });
        return { response: { status: 'queued_for_confirmation' } };
      }

      default:
        return { response: { error: `Unknown tool: ${name}` } };
    }
  };

  const loopResult = await runGeminiToolLoop({
    contents,
    systemInstruction,
    functionDeclarations: FARMER_TOOL_DECLARATIONS,
    executeTool,
    maxIterations: 6,
    apiKey,
  });

  if (!loopResult.ok) {
    return null;
  }

  if (pendingMutatingActions.length > 0 && !nextFollowUp) {
    const summary = buildConfirmationSummary(pendingMutatingActions, snapshot);
    return {
      reply: summary,
      actions: nonMutatingActions,
      nextFollowUp: null,
      pendingConfirmation: { summary, actions: pendingMutatingActions },
      engine: 'gemini',
      openCamera,
      triggerCameraCapture,
    };
  }

  const reply = loopResult.reply.trim();
  if (!reply && nonMutatingActions.length === 0 && !nextFollowUp && !openCamera) {
    return null;
  }

  return {
    reply:
      reply ||
      (snapshot.lang === 'bn'
        ? 'কাজটি সম্পন্ন করেছি।'
        : 'Done.'),
    actions: nonMutatingActions,
    nextFollowUp,
    pendingConfirmation: null,
    engine: 'gemini',
    openCamera,
    triggerCameraCapture,
  };
}

export async function planFarmerAgentActions(
  transcript: string,
  snapshot: FarmerAppSnapshot
): Promise<AgentPlan> {
  // Always handle active confirmation/follow-up turns deterministically first
  const confirmedOrEdited = handlePendingConfirmationTurn(transcript, snapshot);
  if (confirmedOrEdited) return confirmedOrEdited;

  const followUpHandled = handlePendingFollowUpTurn(transcript, snapshot);
  if (followUpHandled) return followUpHandled;

  const geminiPlan = await planWithGeminiAgentLoop(transcript, snapshot);
  if (geminiPlan) {
    return geminiPlan;
  }

  return planWithLocalAgent(transcript, snapshot);
}

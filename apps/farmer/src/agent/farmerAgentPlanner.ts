import {
  FARM_PRODUCTS,
  Language,
  ProductId,
} from '@krishi/shared';
import {
  FARMER_COPY,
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

function normalizeDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BN_DIGIT_MAP[ch] ?? ch);
}

function getProductInfo(productId: ProductId) {
  return (
    FARM_PRODUCTS.find((p) => p.id === productId) ?? FARM_PRODUCTS[0]
  );
}

function detectCrop(text: string): ProductId | undefined {
  const lower = text.toLowerCase();
  if (/(tomato|টমেটো|টমাটো|tomat)/i.test(lower)) return 'tomato';
  if (/(potato|আলু|\balu\b|aaloo)/i.test(lower)) return 'potato';
  if (/(onion|পেঁয়াজ|পেয়াজ|পেয়াজ|peyaj|piyaj|piaj)/i.test(lower)) return 'onion';
  if (/(eggplant|brinjal|বেগুন|begun)/i.test(lower)) return 'eggplant';
  return undefined;
}

function parseHarvestNumbers(text: string): { kg?: number; pricePerKg?: number } {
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

  const priceMatch = normalized.match(
    /(?:@|at|for|দরে|দাম|রেট|rate)?\s*(?:৳|tk|taka|টাকা)?\s*(\d+)\s*(?:৳|tk|taka|টাকা|per\s*kg|\/\s*kg|দরে)/i
  );
  if (priceMatch) {
    const parsedPrice = Math.round(Number(priceMatch[1]));
    if (parsedPrice > 0 && parsedPrice !== kg) {
      pricePerKg = parsedPrice;
    }
  }

  // If no explicit unit found for kg, use the first standalone number
  if (kg === undefined) {
    const numMatch = normalized.match(/\b(\d+)\b/);
    if (numMatch) {
      const val = Number(numMatch[1]);
      if (val > 0 && val <= 10000 && val !== pricePerKg) {
        kg = val;
      }
    }
  }

  return { kg, pricePerKg };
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
          new: { bn: 'নতুন অর্ডার ট্যাব খোলা হয়েছে', en: 'Opened New Order tab' },
          prepare: { bn: 'প্রস্তুতি ট্যাব খোলা হয়েছে', en: 'Opened Prepare tab' },
          handover: { bn: 'হস্তান্তর ট্যাব খোলা হয়েছে', en: 'Opened Handover tab' },
          all: { bn: 'সব অর্ডার তালিকা খোলা হয়েছে', en: 'Opened All Orders tab' },
        };
        return subNames[action.ordersTab][lang];
      }
      return viewNames[action.view][lang];
    }
    case 'list_harvest': {
      const prod = getProductInfo(action.productId);
      const crop = lang === 'bn' ? prod.nameBn : prod.name;
      const kg = formatFarmerNumber(action.kg, lang);
      const rate = formatFarmerCurrency(
        action.pricePerKg ?? prod.pricePerKg,
        lang
      );
      return lang === 'bn'
        ? `${kg} কেজি ${crop} (${rate}/কেজি) তালিকাভুক্ত করা হয়েছে`
        : `Listed ${kg} kg ${crop} at ${rate}/kg`;
    }
    case 'remove_last_harvest':
      return lang === 'bn'
        ? 'সর্বশেষ তালিকাভুক্ত ফসল মুছে ফেলা হয়েছে'
        : 'Removed latest harvest listing';
    case 'accept_featured_order':
      return lang === 'bn'
        ? 'নতুন টমেটো অর্ডার (৮০ কেজি) গ্রহণ করা হয়েছে'
        : 'Accepted featured tomato order (80 kg)';
    case 'decline_featured_order':
      return lang === 'bn'
        ? 'নতুন টমেটো অর্ডার বাতিল করা হয়েছে'
        : 'Declined featured tomato order';
    case 'undo_featured_order':
      return lang === 'bn'
        ? 'নতুন অর্ডার পুনরায় পেন্ডিং করা হয়েছে'
        : 'Restored featured order to pending';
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
          ? `সব অর্ডার ${statusBn} করা হয়েছে`
          : `${statusEn} all orders`;
      }
      if (action.crop) {
        const prod = getProductInfo(action.crop);
        return lang === 'bn'
          ? `${prod.nameBn} অর্ডার ${statusBn} করা হয়েছে`
          : `${statusEn} ${prod.name} order`;
      }
      return lang === 'bn'
        ? `অর্ডার ${statusBn} করা হয়েছে`
        : `${statusEn} order`;
    }
    case 'mark_order_prepared':
      return lang === 'bn'
        ? 'ক্রেট পিকআপের জন্য প্রস্তুত হিসেবে চিহ্নিত করা হয়েছে'
        : 'Marked crates ready for pickup';
    case 'complete_handover':
      return lang === 'bn'
        ? 'ড্রাইভারের কাছে হস্তান্তর সম্পন্ন করা হয়েছে'
        : 'Confirmed tracked handover to driver';
    case 'call_driver':
      return lang === 'bn'
        ? 'পিকআপ ড্রাইভারকে কল করা হচ্ছে'
        : 'Calling pickup driver';
    case 'read_market_rates':
      return lang === 'bn'
        ? 'আজকের বাজার দর পড়ে শোনানো হয়েছে'
        : 'Read today’s market rates';
    case 'show_money':
      return action.tab === 'week'
        ? lang === 'bn'
          ? 'সাপ্তাহিক আয় ও লাভ দেখানো হয়েছে'
          : 'Opened weekly earnings summary'
        : lang === 'bn'
          ? 'অর্ডার পেমেন্টের হিসাব দেখানো হয়েছে'
          : 'Opened order payment breakdown';
    case 'submit_dispute':
      return lang === 'bn'
        ? 'টাকা কর্তনের অভিযোগ জমা দেওয়া হয়েছে'
        : 'Submitted payment deduction dispute';
    case 'call_support':
      return lang === 'bn'
        ? 'অঙ্কুর হেল্পলাইনে কল করা হচ্ছে'
        : 'Calling Ankur support helpline';
    case 'change_language':
      return action.lang === 'bn'
        ? 'ভাষা বাংলায় পরিবর্তন করা হয়েছে'
        : 'Switched app language to English';
    case 'read_summary':
      return lang === 'bn'
        ? 'আজকের কাজের সারসংক্ষেপ পড়ে শোনানো হয়েছে'
        : 'Read daily status summary';
    case 'sign_out':
      return lang === 'bn'
        ? 'অ্যাকাউন্ট থেকে সাইন আউট করা হয়েছে'
        : 'Signed out of account';
  }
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
    return lang === 'bn' ? `${name} ${rate}` : `${name} ${rate}`;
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
        ? 'পরবর্তী কাজ হলো ড্রাইভার এলে কিউআর দেখিয়ে ক্রেট হস্তান্তর করা।'
        : acceptedOrders.length > 0
          ? 'পরবর্তী কাজ হলো নিশ্চিত করা অর্ডারটি পিকআপের জন্য প্রস্তুত করা।'
          : firstPending
            ? `পরবর্তী কাজ হলো নতুন ${formatFarmerNumber(firstPending.kg, 'bn')} কেজি ${firstPending.cropBn} অর্ডারটি গ্রহণ করা।`
            : 'এখন কোনো পেন্ডিং অর্ডার নেই। নতুন ফসল বিক্রি করতে পারেন।';

    return `${farmerName}, আপনার ${formatFarmerNumber(pendingOrders.length, 'bn')}টি পেন্ডিং অর্ডার এবং ${formatFarmerNumber(listedHarvests.length, 'bn')}টি তালিকাভুক্ত ফসল রয়েছে। নিশ্চিত অর্ডার থেকে মোট আয় ${formatFarmerCurrency(totalEarned, 'bn')}। ${nextStep}`;
  }

  const nextStep = handoverDone
    ? 'Today’s handover is complete.'
    : orderPrepared
      ? 'Your next step is handing over the crates with the QR code to the driver.'
      : acceptedOrders.length > 0
        ? 'Your next step is preparing your accepted order for pickup.'
        : firstPending
          ? `Your next step is reviewing and accepting the ${firstPending.kg} kg ${firstPending.crop} order.`
          : 'You have no pending orders right now. You can list a new harvest anytime.';

  return `${farmerName}, you have ${pendingOrders.length} pending orders and ${listedHarvests.length} listed harvests. Your total accepted earnings are ${formatFarmerCurrency(totalEarned, 'en')}. ${nextStep}`;
}

function parseSingleClause(
  clause: string,
  snapshot: FarmerAppSnapshot
): { actions: FarmerAgentAction[]; replyParts: string[] } {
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

  // 2. Sign out
  if (/(sign\s*out|log\s*out|সাইন\s*আউট|লগ\s*আউট|বের\s*হয়ে\s*যাও)/i.test(lower)) {
    actions.push({ type: 'sign_out' });
    replyParts.push(
      lang === 'bn' ? 'আপনার অ্যাকাউন্ট থেকে সাইন আউট করা হচ্ছে।' : 'Signing you out now.'
    );
    return { actions, replyParts };
  }

  // 3. Call driver / support
  if (
    /(call|phone|dial|ফোন|কল).*(driver|van|rider|ড্রাইভার|চালক|ভ্যান)|(driver|van|ড্রাইভার|চালক).*(call|phone|ফোন|কল)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'call_driver' });
    replyParts.push(
      lang === 'bn'
        ? 'পিকআপ ড্রাইভার কামাল ভাইকে কল করা হচ্ছে।'
        : 'Dialing pickup driver Kamal now.'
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

  // 4. Submit dispute
  if (
    /(dispute|complain|complaint|report deduction|wrong deduction|অভিযোগ|ডিসপিউট|আপত্তি|ভুল\s*কাটা)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'submit_dispute', reason: text });
    replyParts.push(FARMER_COPY[lang].help.disputeDone);
    return { actions, replyParts };
  }

  // 5. Remove harvest
  if (
    /(remove|delete|cancel|undo|মুছে|বাদ|বাতিল).*(harvest|listing|ফসল|লিস্ট)/i.test(
      lower
    )
  ) {
    const crop = detectCrop(lower);
    actions.push({ type: 'remove_last_harvest', productId: crop });
    replyParts.push(
      lang === 'bn'
        ? 'সর্বশেষ তালিকাভুক্ত ফসলটি মুছে ফেলা হয়েছে।'
        : 'Removed the latest harvest listing.'
    );
    return { actions, replyParts };
  }

  // 6. List / sell harvest with crop or explicit quantity
  const detectedCrop = detectCrop(lower);
  const { kg, pricePerKg } = parseHarvestNumbers(lower);
  const isOrderIntent = /(order|অর্ডার|swapno|স্বপ্ন|meena|মীনা|accept|decline|reject|skip|গ্রহণ|বাতিল|বাদ)/i.test(
    lower
  );
  const isPriceQuery = /(rate|price|দাম|দর|বাজার\s*দর|কত\s*টাকা\s*কেজি)/i.test(lower) &&
    !/(sell|list|add|post|have|বিক্রি|লিস্ট|যোগ|আছে|তুলতে|তালিকা)/i.test(lower);

  if (
    !isOrderIntent &&
    !isPriceQuery &&
    ((detectedCrop &&
      (kg !== undefined ||
        /(sell|list|add|post|have|harvest|বিক্রি|লিস্ট|যোগ|আছে|ফসল|তালিকা)/i.test(lower))) ||
      /(list\s+harvest|add\s+harvest|sell\s+crop|ফসল\s+বিক্রি|নতুন\s+ফসল\s+যোগ)/i.test(lower))
  ) {
    if (!detectedCrop && kg === undefined) {
      actions.push({ type: 'navigate', view: 'add_harvest' });
      replyParts.push(
        lang === 'bn'
          ? 'ফসল বিক্রির স্ক্রিন খোলা হয়েছে। কোন ফসল কত কেজি বিক্রি করবেন তা বলুন।'
          : 'Opened Add Harvest. Tell me which crop and how many kg you want to list.'
      );
      return { actions, replyParts };
    }

    const productId: ProductId = detectedCrop ?? 'tomato';
    const prod = getProductInfo(productId);
    const finalKg = kg ?? 50;
    const finalPrice = pricePerKg ?? prod.pricePerKg;
    const hasPhoto = /(photo|picture|ছবি)/i.test(lower);

    actions.push({
      type: 'list_harvest',
      productId,
      kg: finalKg,
      pricePerKg: finalPrice,
      hasPhoto,
    });

    const cropLabel = lang === 'bn' ? prod.nameBn : prod.name;
    const kgStr = formatFarmerNumber(finalKg, lang);
    const priceStr = formatFarmerCurrency(finalPrice, lang);
    replyParts.push(
      lang === 'bn'
        ? `হয়ে গেছে! ${kgStr} কেজি ${cropLabel} কেজি প্রতি ${priceStr} দরে বিক্রি তালিকায় যোগ করা হয়েছে।`
        : `Done! Listed ${kgStr} kg of ${cropLabel} at ${priceStr} per kg.`
    );
    return { actions, replyParts };
  }

  // 7. Complete Handover
  if (
    /(complete\s*handover|confirm\s*handover|handover\s*done|hand\s*over|gave\s*to\s*driver|হ্যান্ডওভার|হস্তান্তর\s*(?:সম্পন্ন|নিশ্চিত|করো|হয়েছে)|ভ্যানে\s*তুলে|ড্রাইভারকে\s*দিয়েছি)/i.test(
      lower
    )
  ) {
    if (/(open|show|go|দেখাও|যাও)/i.test(lower) && !/(confirm|complete|done|নিশ্চিত|সম্পন্ন|দিয়েছি)/i.test(lower)) {
      actions.push({ type: 'navigate', view: 'orders', ordersTab: 'handover' });
      replyParts.push(
        lang === 'bn'
          ? 'হস্তান্তর স্ক্রিন খোলা হয়েছে।'
          : 'Opened the tracked handover screen.'
      );
      return { actions, replyParts };
    }
    actions.push({ type: 'complete_handover' });
    replyParts.push(FARMER_COPY[lang].handover.doneSpeech);
    return { actions, replyParts };
  }

  // 8. Mark Crates Prepared / Ready for pickup
  if (
    /(crate|crates|pack|packed|prepared|ready\s*for\s*pickup|mark\s*ready|ক্রেট|প্যাক|প্রস্তুত\s*(?:আছে|করেছি|হয়েছে|করো)|রেডি\s*(?:আছে|করেছি|হয়েছে|করো))/i.test(
      lower
    )
  ) {
    if (/(open|show|go|দেখাও|যাও)/i.test(lower) && !/(mark|ready|packed|done|করেছি|হয়েছে|রেডি)/i.test(lower)) {
      actions.push({ type: 'navigate', view: 'orders', ordersTab: 'prepare' });
      replyParts.push(
        lang === 'bn' ? 'প্রস্তুতি স্ক্রিন খোলা হয়েছে।' : 'Opened Prepare for Pickup.'
      );
      return { actions, replyParts };
    }
    actions.push({ type: 'mark_order_prepared' });
    replyParts.push(FARMER_COPY[lang].prepare.readySpeech);
    return { actions, replyParts };
  }

  // 9. Accept / Decline / Undo Orders (matched dynamically against live Supabase orders)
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
  const matchedOrderId = shopMatchedOrder?.id ?? indexOrder?.id;

  if (/(accept|confirm|approve|take|গ্রহণ|নিবো|নিচ্ছি|এক্সেপ্ট|হ্যাঁ\s*অর্ডার|রাজি)/i.test(lower)) {
    if (wantsAll) {
      actions.push({ type: 'update_order_status', status: 'accepted', all: true });
      replyParts.push(
        lang === 'bn'
          ? 'সব পেন্ডিং অর্ডার গ্রহণ করা হয়েছে।'
          : 'Accepted all pending orders.'
      );
      return { actions, replyParts };
    }

    if (matchedOrderId || detectedCrop) {
      actions.push({
        type: 'update_order_status',
        status: 'accepted',
        orderId: matchedOrderId,
        crop: matchedOrderId ? undefined : detectedCrop,
      });
      replyParts.push(
        lang === 'bn'
          ? 'অর্ডারটি গ্রহণ করা হয়েছে।'
          : 'Order accepted successfully.'
      );
      return { actions, replyParts };
    }

    const nextPending = snapshot.orders.find((o) => o.status === 'pending');
    if (nextPending) {
      actions.push({
        type: 'update_order_status',
        status: 'accepted',
        orderId: nextPending.id,
      });
      const crop = lang === 'bn' ? nextPending.cropBn : nextPending.crop;
      replyParts.push(
        lang === 'bn'
          ? `${crop} অর্ডারটি গ্রহণ করা হয়েছে।`
          : `Accepted the ${crop} order.`
      );
      return { actions, replyParts };
    }

    actions.push({ type: 'navigate', view: 'orders', ordersTab: 'all' });
    replyParts.push(
      lang === 'bn'
        ? 'এখন কোনো পেন্ডিং অর্ডার নেই।'
        : 'There are no pending orders right now.'
    );
    return { actions, replyParts };
  }

  if (/(decline|reject|skip|cancel|বাতিল|বাদ\s*দাও|নিবো\s*না|না\s*করে|স্কিপ)/i.test(lower)) {
    if (wantsAll) {
      actions.push({ type: 'update_order_status', status: 'rejected', all: true });
      replyParts.push(
        lang === 'bn' ? 'সব পেন্ডিং অর্ডার বাতিল করা হয়েছে।' : 'Declined all pending orders.'
      );
      return { actions, replyParts };
    }

    if (matchedOrderId || detectedCrop) {
      actions.push({
        type: 'update_order_status',
        status: 'rejected',
        orderId: matchedOrderId,
        crop: matchedOrderId ? undefined : detectedCrop,
      });
      replyParts.push(
        lang === 'bn' ? 'অর্ডারটি বাতিল করা হয়েছে।' : 'Order skipped.'
      );
      return { actions, replyParts };
    }

    actions.push({ type: 'decline_featured_order' });
    replyParts.push(FARMER_COPY[lang].newOrder.declinedSpeech);
    return { actions, replyParts };
  }

  if (/(undo|restore|reset|ফিরিয়ে\s*আনো|আগের\s*অবস্থায়)/i.test(lower)) {
    if (wantsAll) {
      actions.push({ type: 'update_order_status', status: 'pending', all: true });
      replyParts.push(
        lang === 'bn'
          ? 'সব অর্ডার আবার পেন্ডিং অবস্থায় ফিরিয়ে আনা হয়েছে।'
          : 'Restored all orders to pending.'
      );
      return { actions, replyParts };
    }
    if (matchedOrderId || detectedCrop) {
      actions.push({
        type: 'update_order_status',
        status: 'pending',
        orderId: matchedOrderId,
        crop: matchedOrderId ? undefined : detectedCrop,
      });
      replyParts.push(
        lang === 'bn' ? 'অর্ডারটি আবার পেন্ডিং করা হয়েছে।' : 'Restored order to pending.'
      );
      return { actions, replyParts };
    }
    actions.push({ type: 'undo_featured_order' });
    replyParts.push(
      lang === 'bn' ? 'অর্ডারটি আবার পেন্ডিং করা হয়েছে।' : 'Restored order to pending.'
    );
    return { actions, replyParts };
  }

  // 10. Market rates
  if (/(market|rate|price|বাজার|দাম|দর)/i.test(lower)) {
    actions.push({ type: 'read_market_rates', productId: detectedCrop });
    replyParts.push(buildMarketRateSpeech(lang, detectedCrop));
    return { actions, replyParts };
  }

  // 11. Money, Weekly income, Deduction explanation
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
          : `You have earned ${formatFarmerCurrency(totalEarned, 'en')} across ${acceptedOrders.length} accepted orders.`
      );
    } else if (latestOrder) {
      replyParts.push(
        lang === 'bn'
          ? `আপনার সর্বশেষ ${latestOrder.cropBn} অর্ডারের পেমেন্ট ${formatFarmerCurrency(latestOrder.payout, 'bn')}।`
          : `Your latest ${latestOrder.crop} order payout is ${formatFarmerCurrency(latestOrder.payout, 'en')}.`
      );
    } else {
      replyParts.push(
        lang === 'bn'
          ? 'এখনো কোনো নিশ্চিত অর্ডার নেই। অর্ডার গ্রহণ করলে এখানে পেমেন্টের হিসাব দেখাবে।'
          : 'No accepted orders yet. Once you accept an order, your payout breakdown will appear here.'
      );
    }
    return { actions, replyParts };
  }

  // 12. Daily Summary / Next Task
  if (
    /(summary|status|overview|next\s*task|what\s*next|how\s*many\s*order|সারসংক্ষেপ|অবস্থা|পরের\s*কাজ|কয়টা\s*অর্ডার|আজকের\s*কাজ)/i.test(
      lower
    )
  ) {
    actions.push({ type: 'read_summary' });
    replyParts.push(buildStatusSummarySpeech(snapshot));
    return { actions, replyParts };
  }

  // 13. General Navigation
  if (/(order|অর্ডার)/i.test(lower)) {
    const tab = /(prepare|প্রস্তুত)/i.test(lower)
      ? 'prepare'
      : /(handover|হস্তান্তর)/i.test(lower)
        ? 'handover'
        : /(all|সব|list|তালিকা)/i.test(lower)
          ? 'all'
          : 'new';
    actions.push({ type: 'navigate', view: 'orders', ordersTab: tab });
    replyParts.push(
      lang === 'bn' ? 'অর্ডার স্ক্রিন খোলা হয়েছে।' : 'Opened your orders.'
    );
    return { actions, replyParts };
  }

  if (/(home|বাড়ি|হোম|মূল\s*পাতা)/i.test(lower)) {
    actions.push({ type: 'navigate', view: 'home' });
    replyParts.push(
      lang === 'bn' ? 'হোম স্ক্রিনে ফিরে আসা হয়েছে।' : 'Back on the Home screen.'
    );
    return { actions, replyParts };
  }

  if (/(help|সাহায্য|হেল্প|সহায়তা)/i.test(lower)) {
    actions.push({ type: 'navigate', view: 'help' });
    replyParts.push(
      lang === 'bn' ? 'সাহায্য স্ক্রিন খোলা হয়েছে।' : 'Opened the Help screen.'
    );
    return { actions, replyParts };
  }

  if (/(sell|harvest|crop|ফসল|বিক্রি)/i.test(lower)) {
    actions.push({ type: 'navigate', view: 'add_harvest' });
    replyParts.push(
      lang === 'bn'
        ? 'ফসল বিক্রির স্ক্রিন খোলা হয়েছে।'
        : 'Opened Add Harvest screen.'
    );
    return { actions, replyParts };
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
          ? 'আমি কিছু শুনতে পাইনি। আবার বলুন কী করতে চান।'
          : 'I did not catch that. Please tell me what you would like to do.',
      actions: [],
      engine: 'local',
    };
  }

  // Split compound instructions into sequential clauses
  const clauses = cleaned
    .split(/\s*(?:\band\b|\bthen\b|তারপর|এবং|এরপর|,|;)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const combinedActions: FarmerAgentAction[] = [];
  const combinedReplies: string[] = [];

  for (const clause of clauses) {
    const { actions, replyParts } = parseSingleClause(clause, snapshot);
    combinedActions.push(...actions);
    combinedReplies.push(...replyParts);
  }

  // If splitting missed a full-sentence match, try the full string once
  if (combinedActions.length === 0 && clauses.length > 1) {
    const full = parseSingleClause(cleaned, snapshot);
    combinedActions.push(...full.actions);
    combinedReplies.push(...full.replyParts);
  }

  if (combinedActions.length === 0) {
    const fallback =
      snapshot.lang === 'bn'
        ? 'আমি আপনাকে সাহায্য করতে প্রস্তুত! বলতে পারেন: "৫০ কেজি আলু বিক্রি লিস্ট করো", "সব অর্ডার গ্রহণ করো", "ক্রেট রেডি করেছি", "আজকের বাজার দর বলো", অথবা "সাপ্তাহিক আয় দেখাও"।'
        : 'I can run any task for you! Try saying: "List 50 kg potatoes", "Accept all orders", "Mark crates ready", "Read market rates", or "Show my weekly profit".';
    return {
      reply: fallback,
      actions: [],
      engine: 'local',
    };
  }

  return {
    reply: combinedReplies.join(' '),
    actions: combinedActions,
    engine: 'local',
  };
}

function isValidAction(item: unknown): item is FarmerAgentAction {
  if (!item || typeof item !== 'object') return false;
  const record = item as Record<string, unknown>;
  const type = record.type;
  if (typeof type !== 'string') return false;

  const allowedTypes = new Set([
    'navigate',
    'list_harvest',
    'remove_last_harvest',
    'accept_featured_order',
    'decline_featured_order',
    'undo_featured_order',
    'update_order_status',
    'mark_order_prepared',
    'complete_handover',
    'call_driver',
    'read_market_rates',
    'show_money',
    'submit_dispute',
    'call_support',
    'change_language',
    'read_summary',
    'sign_out',
  ]);
  return allowedTypes.has(type);
}

export function isGeminiConfigured(): boolean {
  return Boolean((process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '').trim());
}

export async function planFarmerAgentActions(
  transcript: string,
  snapshot: FarmerAppSnapshot
): Promise<AgentPlan> {
  const apiKey = (process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    return planWithLocalAgent(transcript, snapshot);
  }

  const systemPrompt = `You are the Ankur Farmer AI Voice Agent. You control a mobile app for farmers in Bangladesh.
Always reply concisely in ${snapshot.lang === 'bn' ? 'Bengali (বাংলা)' : 'English'} (unless the user asks to switch language, in which case reply in the requested language).
Return ONLY valid JSON with shape: {"reply": string, "actions": FarmerAgentAction[]}.

Available actions (you may chain multiple actions in order):
- {"type":"navigate","view":"home"|"add_harvest"|"orders"|"money"|"help","ordersTab"?: "new"|"prepare"|"handover"|"all","moneyTab"?: "order"|"week"}
- {"type":"list_harvest","productId":"tomato"|"potato"|"onion"|"eggplant","kg":number,"pricePerKg"?:number,"hasPhoto"?:boolean}
- {"type":"remove_last_harvest","productId"?:"tomato"|"potato"|"onion"|"eggplant"}
- {"type":"accept_featured_order"}
- {"type":"decline_featured_order"}
- {"type":"undo_featured_order"}
- {"type":"update_order_status","status":"accepted"|"rejected"|"pending","orderId"?:string,"crop"?:"tomato"|"potato"|"onion"|"eggplant","all"?:boolean}
- {"type":"mark_order_prepared"}
- {"type":"complete_handover"}
- {"type":"call_driver"}
- {"type":"read_market_rates","productId"?:"tomato"|"potato"|"onion"|"eggplant"}
- {"type":"show_money","tab":"order"|"week","showDamagePhoto"?:boolean}
- {"type":"submit_dispute","reason"?:string}
- {"type":"call_support"}
- {"type":"change_language","lang":"bn"|"en"}
- {"type":"read_summary"}
- {"type":"sign_out"}

Current app state:
${JSON.stringify({
  farmerName: snapshot.farmerName,
  lang: snapshot.lang,
  view: snapshot.view,
  ordersTab: snapshot.ordersTab,
  moneyTab: snapshot.moneyTab,
  orderPrepared: snapshot.orderPrepared,
  handoverDone: snapshot.handoverDone,
  disputeSubmitted: snapshot.disputeSubmitted,
  orders: snapshot.orders.map((o) => ({
    id: o.id,
    productId: o.productId,
    kg: o.kg,
    payout: o.payout,
    shop: o.shop,
    status: o.status,
  })),
  listedHarvestsCount: snapshot.listedHarvests.length,
  marketPrices: FARM_PRODUCTS.map((p) => ({
    id: p.id,
    name: p.name,
    pricePerKg: p.pricePerKg,
  })),
  acceptedTotalEarnings: snapshot.orders
    .filter((o) => o.status === 'accepted')
    .reduce((sum, o) => sum + o.payout, 0),
})}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nFarmer voice instruction: "${transcript}"` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!response.ok) {
      return planWithLocalAgent(transcript, snapshot);
    }

    const payload = (await response.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
      }[];
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return planWithLocalAgent(transcript, snapshot);
    }

    const parsed = JSON.parse(rawText) as {
      reply?: unknown;
      actions?: unknown;
    };

    const validActions = Array.isArray(parsed.actions)
      ? parsed.actions.filter(isValidAction)
      : [];
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : planWithLocalAgent(transcript, snapshot).reply;

    return {
      reply,
      actions: validActions,
      engine: 'gemini',
    };
  } catch {
    return planWithLocalAgent(transcript, snapshot);
  }
}

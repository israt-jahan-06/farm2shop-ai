import { getSupabaseClient } from '../auth/supabaseClient';
import { TRANSLATIONS } from '../i18n/translations';
import { Language, UserRole } from '../types';

export type FaqEntry = {
  id: string;
  role: 'all' | UserRole;
  questionEn: string;
  questionBn: string;
  answerEn: string;
  answerBn: string;
  category: string;
  sortOrder: number;
  isFixed: boolean;
  askedCount: number;
};

export type HelplineQueryRecord = {
  id: string;
  role: UserRole;
  userName: string;
  question: string;
  answer: string;
  lang: Language;
  isDispute: boolean;
  status: 'open' | 'answered' | 'resolved';
  createdAt: string;
};

type DbFaqRow = {
  id: string;
  role: 'all' | UserRole;
  question_en: string;
  question_bn: string;
  answer_en: string;
  answer_bn: string;
  category: string;
  sort_order: number;
  is_fixed: boolean;
  asked_count: number;
};

type DbHelplineQueryRow = {
  id: string;
  role: UserRole;
  user_name: string;
  question: string;
  answer: string;
  lang: Language;
  is_dispute: boolean;
  status: 'open' | 'answered' | 'resolved';
  created_at: string;
};

export function getFallbackFixedFaqs(role: UserRole): FaqEntry[] {
  const enTopics = TRANSLATIONS.en.help.topics;
  const bnTopics = TRANSLATIONS.bn.help.topics;

  const base: FaqEntry[] = enTopics.map((enItem, idx) => {
    const bnItem = bnTopics[idx] ?? enItem;
    return {
      id: `faq-fixed-${enItem.num}`,
      role: enItem.num === 2 ? 'farmer' : 'all',
      questionEn: enItem.label,
      questionBn: bnItem.label,
      answerEn: enItem.answer,
      answerBn: bnItem.answer,
      category:
        enItem.num === 1
          ? 'payments'
          : enItem.num === 2
          ? 'pickup'
          : enItem.num === 3
          ? 'quality'
          : 'dispute',
      sortOrder: enItem.num,
      isFixed: true,
      askedCount: 0,
    };
  });

  if (role === 'buyer') {
    base.push({
      id: 'faq-fixed-5',
      role: 'buyer',
      questionEn: '5. How does QR delivery verification work?',
      questionBn: '৫. কিউআর কোড দিয়ে ডেলিভারি যাচাই কীভাবে হয়?',
      answerEn:
        'Scan or verify the 6-character lot code when the rider arrives to confirm produce origin and weight.',
      answerBn:
        'রাইডার পৌঁছালে ৬ অক্ষরের লট কোড বা কিউআর স্ক্যান করে পণ্যের উৎস ও ওজন নিশ্চিত করুন।',
      category: 'verification',
      sortOrder: 5,
      isFixed: true,
      askedCount: 0,
    });
  } else if (role === 'rider') {
    base.push({
      id: 'faq-fixed-6',
      role: 'rider',
      questionEn: '5. How do I get traffic-aware route directions?',
      questionBn: '৫. ট্রাফিক অনুযায়ী রাস্তার দিকনির্দেশনা কীভাবে পাব?',
      answerEn:
        'Open the Route tab on an active trip to see live Mapbox traffic-aware turn-by-turn directions.',
      answerBn:
        'সক্রিয় ট্রিপে রুট ট্যাব খুললেই ম্যাপবক্সের লাইভ ট্রাফিক-ভিত্তিক রাস্তার দিকনির্দেশনা দেখা যাবে।',
      category: 'navigation',
      sortOrder: 5,
      isFixed: true,
      askedCount: 0,
    });
  }

  return base.filter((item) => item.role === 'all' || item.role === role);
}

function mapDbFaq(row: DbFaqRow): FaqEntry {
  return {
    id: row.id,
    role: row.role,
    questionEn: row.question_en,
    questionBn: row.question_bn,
    answerEn: row.answer_en,
    answerBn: row.answer_bn,
    category: row.category,
    sortOrder: row.sort_order,
    isFixed: row.is_fixed,
    askedCount: row.asked_count ?? 0,
  };
}

function mapDbQuery(row: DbHelplineQueryRow): HelplineQueryRecord {
  return {
    id: row.id,
    role: row.role,
    userName: row.user_name,
    question: row.question,
    answer: row.answer,
    lang: row.lang,
    isDispute: row.is_dispute,
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function fetchFixedFaqs(role: UserRole): Promise<FaqEntry[]> {
  const client = getSupabaseClient(role);
  if (!client) {
    return getFallbackFixedFaqs(role);
  }

  try {
    const { data, error } = await client
      .from('faq_items')
      .select('*')
      .in('role', ['all', role])
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return getFallbackFixedFaqs(role);
    }

    return (data as DbFaqRow[]).map(mapDbFaq);
  } catch {
    return getFallbackFixedFaqs(role);
  }
}

export async function fetchSampledPastQuestions(
  role: UserRole,
  limit = 5
): Promise<HelplineQueryRecord[]> {
  const client = getSupabaseClient(role);
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('helpline_queries')
      .select('*')
      .eq('role', role)
      .neq('question', '')
      .order('created_at', { ascending: false })
      .limit(36);

    if (error || !data || data.length === 0) {
      return [];
    }

    const mapped = (data as DbHelplineQueryRow[])
      .map(mapDbQuery)
      .filter((item) => item.question.trim().length >= 3);

    // Deduplicate by normalized question text
    const uniqueMap = new Map<string, HelplineQueryRecord>();
    for (const item of mapped) {
      const key = item.question.trim().toLowerCase();
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, item);
      }
    }

    const unique = Array.from(uniqueMap.values());
    if (unique.length <= limit) {
      return unique;
    }

    // Keep the most recent question first, then randomly sample from the rest
    const [latest, ...rest] = unique;
    for (let i = rest.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = rest[i];
      rest[i] = rest[j];
      rest[j] = tmp;
    }

    return [latest, ...rest.slice(0, Math.max(0, limit - 1))];
  } catch {
    return [];
  }
}

export async function submitHelplineQuery(input: {
  role: UserRole;
  userName?: string;
  question: string;
  answer: string;
  lang: Language;
  isDispute?: boolean;
}): Promise<HelplineQueryRecord | null> {
  const client = getSupabaseClient(input.role);
  const id = `hq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const localRecord: HelplineQueryRecord = {
    id,
    role: input.role,
    userName: input.userName?.trim() || '',
    question: input.question.trim(),
    answer: input.answer.trim(),
    lang: input.lang,
    isDispute: Boolean(input.isDispute),
    status: input.isDispute ? 'open' : 'answered',
    createdAt: now,
  };

  if (!client || !localRecord.question) {
    return localRecord;
  }

  try {
    const { data: userData } = await client.auth.getUser();
    const userId = userData.user?.id ?? null;

    const { data, error } = await client
      .from('helpline_queries')
      .insert({
        id: localRecord.id,
        user_id: userId,
        role: localRecord.role,
        user_name: localRecord.userName,
        question: localRecord.question,
        answer: localRecord.answer,
        lang: localRecord.lang,
        is_dispute: localRecord.isDispute,
        status: localRecord.status,
      })
      .select()
      .single();

    if (error || !data) {
      return localRecord;
    }

    return mapDbQuery(data as DbHelplineQueryRow);
  } catch {
    return localRecord;
  }
}

export function matchFaqAnswer(
  question: string,
  faqs: FaqEntry[],
  lang: Language
): string | null {
  const lower = question.toLowerCase();
  if (/(payment|money|bkash|nagad|টাকা|বিকাশ|নগদ|পেমেন্ট)/i.test(lower)) {
    const match = faqs.find((f) => f.category === 'payments');
    if (match) return lang === 'bn' ? match.answerBn : match.answerEn;
  }
  if (/(driver|pickup|van|arrive|গাড়ি|গাড়ি|চালক|পিকআপ|আসবে)/i.test(lower)) {
    const match = faqs.find((f) => f.category === 'pickup');
    if (match) return lang === 'bn' ? match.answerBn : match.answerEn;
  }
  if (/(pack|crate|tomato|quality|প্যাক|ক্রেট|টমেটো|মান)/i.test(lower)) {
    const match = faqs.find((f) => f.category === 'quality');
    if (match) return lang === 'bn' ? match.answerBn : match.answerEn;
  }
  if (/(dispute|problem|weight|damage|সমস্যা|অভিযোগ|ওজন|নষ্ট)/i.test(lower)) {
    const match = faqs.find((f) => f.category === 'dispute');
    if (match) return lang === 'bn' ? match.answerBn : match.answerEn;
  }
  if (/(qr|verify|scan|কোড|কিউআর|যাচাই)/i.test(lower)) {
    const match = faqs.find((f) => f.category === 'verification');
    if (match) return lang === 'bn' ? match.answerBn : match.answerEn;
  }
  if (/(route|map|traffic|রাস্তা|ম্যাপ|ট্রাফিক)/i.test(lower)) {
    const match = faqs.find((f) => f.category === 'navigation');
    if (match) return lang === 'bn' ? match.answerBn : match.answerEn;
  }
  return null;
}

export function subscribeToHelplineUpdates(
  role: UserRole,
  onUpdate: () => void
): () => void {
  const client = getSupabaseClient(role);
  if (!client) return () => undefined;

  const channel = client
    .channel(`helpline-live-${Date.now()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'helpline_queries' },
      () => onUpdate()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'faq_items' },
      () => onUpdate()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

import { ProductId } from '../types';

export type ProduceCategory = 'vegetables' | 'spices' | 'leafy';

export type ProduceCatalogItem = {
  key: string;
  name: string;
  nameBn: string;
  category: ProduceCategory;
  defaultKg: number;
  productId: ProductId;
};

/**
 * Wholesale produce catalog for buyer requests (product & amount only).
 * Actual prices come from matched farmer harvest offers.
 * Each item maps `productId` to the four Supabase CHECK-constrained IDs
 * ('potato' | 'tomato' | 'onion' | 'eggplant') so database inserts and
 * bundled thumbnail assets always remain valid.
 */
export const BUYER_PRODUCE_CATALOG: ProduceCatalogItem[] = [
  {
    key: 'tomato',
    name: 'Tomato',
    nameBn: 'টমেটো',
    category: 'vegetables',
    defaultKg: 20,
    productId: 'tomato',
  },
  {
    key: 'potato',
    name: 'Potato',
    nameBn: 'আলু',
    category: 'vegetables',
    defaultKg: 30,
    productId: 'potato',
  },
  {
    key: 'onion',
    name: 'Onion',
    nameBn: 'পেঁয়াজ',
    category: 'spices',
    defaultKg: 25,
    productId: 'onion',
  },
  {
    key: 'eggplant',
    name: 'Eggplant',
    nameBn: 'বেগুন',
    category: 'vegetables',
    defaultKg: 20,
    productId: 'eggplant',
  },
  {
    key: 'green_chili',
    name: 'Green Chili',
    nameBn: 'কাঁচামরিচ',
    category: 'spices',
    defaultKg: 10,
    productId: 'eggplant',
  },
  {
    key: 'garlic',
    name: 'Garlic',
    nameBn: 'রসুন',
    category: 'spices',
    defaultKg: 10,
    productId: 'onion',
  },
  {
    key: 'ginger',
    name: 'Ginger',
    nameBn: 'আদা',
    category: 'spices',
    defaultKg: 10,
    productId: 'potato',
  },
  {
    key: 'cucumber',
    name: 'Cucumber',
    nameBn: 'শসা',
    category: 'vegetables',
    defaultKg: 20,
    productId: 'eggplant',
  },
  {
    key: 'carrot',
    name: 'Carrot',
    nameBn: 'গাজর',
    category: 'vegetables',
    defaultKg: 20,
    productId: 'tomato',
  },
  {
    key: 'cauliflower',
    name: 'Cauliflower',
    nameBn: 'ফুলকপি',
    category: 'vegetables',
    defaultKg: 25,
    productId: 'potato',
  },
  {
    key: 'cabbage',
    name: 'Cabbage',
    nameBn: 'বাঁধাকপি',
    category: 'vegetables',
    defaultKg: 25,
    productId: 'eggplant',
  },
  {
    key: 'pumpkin',
    name: 'Pumpkin',
    nameBn: 'মিষ্টিকুমড়া',
    category: 'vegetables',
    defaultKg: 30,
    productId: 'tomato',
  },
  {
    key: 'okra',
    name: 'Okra',
    nameBn: 'ঢেঁড়স',
    category: 'vegetables',
    defaultKg: 15,
    productId: 'eggplant',
  },
  {
    key: 'bitter_gourd',
    name: 'Bitter Gourd',
    nameBn: 'করলা',
    category: 'vegetables',
    defaultKg: 15,
    productId: 'eggplant',
  },
  {
    key: 'pointed_gourd',
    name: 'Pointed Gourd',
    nameBn: 'পটল',
    category: 'vegetables',
    defaultKg: 15,
    productId: 'eggplant',
  },
  {
    key: 'bottle_gourd',
    name: 'Bottle Gourd',
    nameBn: 'লাউ',
    category: 'vegetables',
    defaultKg: 20,
    productId: 'eggplant',
  },
  {
    key: 'coriander',
    name: 'Coriander',
    nameBn: 'ধনেপাতা',
    category: 'leafy',
    defaultKg: 5,
    productId: 'eggplant',
  },
  {
    key: 'red_spinach',
    name: 'Red Spinach',
    nameBn: 'লাল শাক',
    category: 'leafy',
    defaultKg: 10,
    productId: 'tomato',
  },
];

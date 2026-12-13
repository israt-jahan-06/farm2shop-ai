import {
  BuyerOrder,
  HarvestListing,
  Order,
  OrderStatus,
  RiderTrip,
  RiderTripStage,
  UserRole,
} from '../types';
import { supabase } from './supabase';

type DbOrderRow = {
  id: string;
  product_id: Order['productId'];
  crop: string;
  crop_bn: string;
  kg: number;
  payout: number;
  time: string;
  time_bn: string;
  shop: string;
  shop_bn: string;
  status: OrderStatus;
};

type DbBuyerOrderRow = {
  id: string;
  code: string;
  title: string;
  title_bn: string;
  kg: number;
  total: number;
  slot: string;
  slot_bn: string;
  status: BuyerOrder['status'];
  stage: BuyerOrder['stage'];
  farmer_name: string;
  farmer_name_bn: string;
  eta_mins: number;
  product_id: BuyerOrder['productId'];
};

type DbRiderTripRow = {
  id: string;
  code: string;
  crop: string;
  crop_bn: string;
  kg: number;
  crates: number;
  fee: number;
  distance_km: number;
  eta_mins: number;
  farmer_name: string;
  farmer_name_bn: string;
  farmer_place: string;
  farmer_place_bn: string;
  buyer_name: string;
  buyer_name_bn: string;
  buyer_place: string;
  buyer_place_bn: string;
  pickup_time: string;
  pickup_time_bn: string;
  stage: RiderTripStage;
  product_id: RiderTrip['productId'];
};

type DbHarvestRow = {
  id: string;
  product_id: HarvestListing['productId'];
  crop: string;
  crop_bn: string;
  kg: number;
  price_per_kg: number;
  farmer_name: string;
  farmer_name_bn: string;
  created_at?: string;
};

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  return supabase;
}

function mapOrderRow(row: DbOrderRow): Order {
  return {
    id: row.id,
    productId: row.product_id,
    crop: row.crop,
    cropBn: row.crop_bn,
    kg: row.kg,
    payout: row.payout,
    time: row.time,
    timeBn: row.time_bn,
    shop: row.shop,
    shopBn: row.shop_bn,
    status: row.status,
  };
}

function mapBuyerOrderRow(row: DbBuyerOrderRow): BuyerOrder {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    titleBn: row.title_bn,
    kg: row.kg,
    total: row.total,
    slot: row.slot,
    slotBn: row.slot_bn,
    status: row.status,
    stage: row.stage,
    farmerName: row.farmer_name,
    farmerNameBn: row.farmer_name_bn,
    etaMins: row.eta_mins,
    productId: row.product_id,
  };
}

function mapRiderTripRow(row: DbRiderTripRow): RiderTrip {
  return {
    id: row.id,
    code: row.code,
    crop: row.crop,
    cropBn: row.crop_bn,
    kg: row.kg,
    crates: row.crates,
    fee: row.fee,
    distanceKm: Number(row.distance_km),
    etaMins: row.eta_mins,
    farmerName: row.farmer_name,
    farmerNameBn: row.farmer_name_bn,
    farmerPlace: row.farmer_place,
    farmerPlaceBn: row.farmer_place_bn,
    buyerName: row.buyer_name,
    buyerNameBn: row.buyer_name_bn,
    buyerPlace: row.buyer_place,
    buyerPlaceBn: row.buyer_place_bn,
    pickupTime: row.pickup_time,
    pickupTimeBn: row.pickup_time_bn,
    stage: row.stage,
    productId: row.product_id,
  };
}

function mapHarvestRow(row: DbHarvestRow): HarvestListing {
  return {
    id: row.id,
    productId: row.product_id || 'tomato',
    crop: row.crop,
    cropBn: row.crop_bn,
    kg: row.kg,
    pricePerKg: row.price_per_kg,
    farmerName: row.farmer_name || 'Farmer',
    farmerNameBn: row.farmer_name_bn || 'কৃষক',
    createdAt: row.created_at,
  };
}

export async function fetchFarmerOrders(): Promise<Order[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as DbOrderRow[]).map(mapOrderRow);
}

export async function updateFarmerOrderStatus(
  id: string,
  status: OrderStatus,
  order?: Order
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('orders').update({ status }).eq('id', id);
  if (error) throw error;

  if (status === 'accepted' && order) {
    const buyerOrderId = id.replace(/^f-/, '');
    const crates = Math.max(1, Math.ceil(order.kg / 25));
    const fee = Math.max(150, Math.round(order.kg * 3.5));
    await client.from('rider_trips').upsert({
      id: `rt-${id}`,
      code: `#${buyerOrderId.slice(-4)}`,
      crop: order.crop,
      crop_bn: order.cropBn,
      kg: order.kg,
      crates,
      fee,
      distance_km: 10.5,
      eta_mins: 24,
      farmer_name: 'Farmer',
      farmer_name_bn: 'কৃষক',
      farmer_place: 'Sabujpur, Bogura',
      farmer_place_bn: 'সবুজপুর, বগুড়া',
      buyer_name: order.shop,
      buyer_name_bn: order.shopBn,
      buyer_place: 'Bogura Sadar',
      buyer_place_bn: 'বগুড়া সদর',
      pickup_time: order.time,
      pickup_time_bn: order.timeBn,
      stage: 'assigned',
      product_id: order.productId,
    });

    if (buyerOrderId !== id) {
      await client
        .from('buyer_orders')
        .update({ stage: 'on_the_way' })
        .eq('id', buyerOrderId);
    }
  }
}

export async function fetchHarvests(): Promise<HarvestListing[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('harvests')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as DbHarvestRow[]).map(mapHarvestRow);
}

export async function createHarvestListing(
  harvest: HarvestListing
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('harvests').insert({
    id: harvest.id,
    product_id: harvest.productId,
    crop: harvest.crop,
    crop_bn: harvest.cropBn,
    kg: harvest.kg,
    price_per_kg: harvest.pricePerKg,
    farmer_name: harvest.farmerName,
    farmer_name_bn: harvest.farmerNameBn,
  });
  if (error) throw error;
}

export async function fetchBuyerOrders(): Promise<BuyerOrder[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('buyer_orders')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as DbBuyerOrderRow[]).map(mapBuyerOrderRow);
}

export async function createBuyerOrder(
  order: BuyerOrder,
  shopName?: string
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('buyer_orders').insert({
    id: order.id,
    code: order.code,
    title: order.title,
    title_bn: order.titleBn,
    kg: order.kg,
    total: order.total,
    slot: order.slot,
    slot_bn: order.slotBn,
    status: order.status,
    stage: order.stage,
    farmer_name: order.farmerName,
    farmer_name_bn: order.farmerNameBn,
    eta_mins: order.etaMins,
    product_id: order.productId,
  });
  if (error) throw error;

  const resolvedShop = shopName?.trim() || 'Buyer Store';
  await client.from('orders').insert({
    id: `f-${order.id}`,
    product_id: order.productId,
    crop: order.title,
    crop_bn: order.titleBn,
    kg: order.kg,
    payout: Math.round(order.total * 0.88),
    time: order.slot,
    time_bn: order.slotBn,
    shop: resolvedShop,
    shop_bn: resolvedShop,
    status: 'pending',
  });
}

export async function markBuyerOrderDelivered(orderId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('buyer_orders')
    .update({ status: 'completed', stage: 'delivered', eta_mins: 0 })
    .eq('id', orderId);
  if (error) throw error;
}

export async function fetchRiderTrips(): Promise<RiderTrip[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('rider_trips')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as DbRiderTripRow[]).map(mapRiderTripRow);
}

export async function advanceRiderTripStage(
  tripId: string,
  stage: RiderTripStage
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('rider_trips')
    .update({ stage })
    .eq('id', tripId);
  if (error) throw error;

  if (stage === 'delivered') {
    const buyerOrderId = tripId.replace(/^rt-f-/, '');
    if (buyerOrderId !== tripId) {
      await client
        .from('buyer_orders')
        .update({ status: 'completed', stage: 'delivered', eta_mins: 0 })
        .eq('id', buyerOrderId);
    }
  }
}

export type UserProfileInput = {
  id: string;
  role: UserRole;
  name: string;
  phone?: string;
  shopName?: string;
  vehicle?: string;
  location?: string;
};

export async function saveUserProfile(
  profile: UserProfileInput
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('profiles').upsert({
      id: profile.id,
      role: profile.role,
      name: profile.name,
      phone: profile.phone ?? '',
      shop_name: profile.shopName ?? '',
      vehicle: profile.vehicle ?? '',
      location: profile.location ?? '',
    });
  } catch {
    // Allow onboarding completion if profiles table is not yet migrated
  }
}

export function subscribeToTableChanges(
  table: 'orders' | 'buyer_orders' | 'rider_trips' | 'harvests',
  onChange: () => void
): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`realtime-${table}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

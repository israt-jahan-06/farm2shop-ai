import { getSupabaseClient } from '../auth/supabaseClient';
import {
  BuyerOrder,
  HarvestListing,
  Order,
  OrderReview,
  OrderStatus,
  RiderTrip,
  RiderTripStage,
  UserRole,
} from '../types';
import { generateLotQrData, getCanonicalOrderKey } from './qrService';
import { uploadProducePhoto } from './storageService';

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
  lot_code?: string | null;
  qr_payload?: string | null;
  farmer_handed_over_at?: string | null;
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
  lot_code?: string | null;
  qr_payload?: string | null;
  rider_qr_verified?: boolean | null;
  buyer_qr_verified?: boolean | null;
  buyer_qr_verified_at?: string | null;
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
  lot_code?: string | null;
  qr_payload?: string | null;
  rider_qr_verified?: boolean | null;
  rider_qr_verified_at?: string | null;
};

type DbReviewRow = {
  id: string;
  order_id: string;
  reviewer_role: UserRole;
  reviewer_name: string;
  target_role: UserRole;
  target_name: string;
  rating: number;
  comment: string;
  created_at?: string;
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
  photo_url?: string | null;
  created_at?: string;
};

function requireSupabase(role: UserRole) {
  const client = getSupabaseClient(role);
  if (!client) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  return client;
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
    lotCode: row.lot_code,
    qrPayload: row.qr_payload,
    farmerHandedOverAt: row.farmer_handed_over_at,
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
    lotCode: row.lot_code,
    qrPayload: row.qr_payload,
    riderQrVerified: Boolean(row.rider_qr_verified),
    buyerQrVerified: Boolean(row.buyer_qr_verified),
    buyerQrVerifiedAt: row.buyer_qr_verified_at,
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
    lotCode: row.lot_code,
    qrPayload: row.qr_payload,
    riderQrVerified: Boolean(row.rider_qr_verified),
    riderQrVerifiedAt: row.rider_qr_verified_at,
  };
}

function mapReviewRow(row: DbReviewRow): OrderReview {
  return {
    id: row.id,
    orderId: row.order_id,
    reviewerRole: row.reviewer_role,
    reviewerName: row.reviewer_name,
    targetRole: row.target_role,
    targetName: row.target_name,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at,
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
    photoUrl: row.photo_url ?? null,
    createdAt: row.created_at,
  };
}

export async function fetchFarmerOrders(): Promise<Order[]> {
  const client = requireSupabase('farmer');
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
  const client = requireSupabase('farmer');
  const { error } = await client.from('orders').update({ status }).eq('id', id);
  if (error) throw error;

  if (status === 'accepted' && order) {
    const buyerOrderId = getCanonicalOrderKey(id);
    const crates = Math.max(1, Math.ceil(order.kg / 25));
    const fee = Math.max(150, Math.round(order.kg * 3.5));
    const qrData = generateLotQrData({
      orderId: id,
      crop: order.crop,
      kg: order.kg,
    });
    const lotCode = order.lotCode || qrData.lotCode;
    const qrPayload = order.qrPayload || qrData.qrPayload;

    await client
      .from('orders')
      .update({ lot_code: lotCode, qr_payload: qrPayload })
      .eq('id', id);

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
      lot_code: lotCode,
      qr_payload: qrPayload,
    });

    if (buyerOrderId !== id) {
      await client
        .from('buyer_orders')
        .update({
          stage: 'on_the_way',
          lot_code: lotCode,
          qr_payload: qrPayload,
        })
        .eq('id', buyerOrderId);
    }
  }
}

export async function completeFarmerHandover(order: Order): Promise<{
  lotCode: string;
  qrPayload: string;
  handedOverAt: string;
}> {
  const client = requireSupabase('farmer');
  const qrData = generateLotQrData({
    orderId: order.id,
    crop: order.crop,
    kg: order.kg,
  });
  const lotCode = order.lotCode || qrData.lotCode;
  const qrPayload = order.qrPayload || qrData.qrPayload;
  const handedOverAt = new Date().toISOString();
  const buyerOrderId = getCanonicalOrderKey(order.id);

  await client
    .from('orders')
    .update({
      lot_code: lotCode,
      qr_payload: qrPayload,
      farmer_handed_over_at: handedOverAt,
    })
    .eq('id', order.id);

  await client
    .from('rider_trips')
    .update({ lot_code: lotCode, qr_payload: qrPayload })
    .eq('id', `rt-${order.id}`);

  if (buyerOrderId !== order.id) {
    await client
      .from('buyer_orders')
      .update({ lot_code: lotCode, qr_payload: qrPayload })
      .eq('id', buyerOrderId);
  }

  return { lotCode, qrPayload, handedOverAt };
}

export async function fetchHarvests(
  role: UserRole = 'farmer'
): Promise<HarvestListing[]> {
  const client = requireSupabase(role);
  const { data, error } = await client
    .from('harvests')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as DbHarvestRow[]).map(mapHarvestRow);
}

export async function createHarvestListing(
  harvest: HarvestListing
): Promise<string | null> {
  const client = requireSupabase('farmer');
  let uploadedPhotoUrl: string | null = null;
  if (harvest.photoUrl) {
    try {
      uploadedPhotoUrl = await uploadProducePhoto(
        'farmer',
        harvest.photoUrl,
        harvest.id
      );
    } catch {
      uploadedPhotoUrl = null;
    }
  }

  const { error } = await client.from('harvests').insert({
    id: harvest.id,
    product_id: harvest.productId,
    crop: harvest.crop,
    crop_bn: harvest.cropBn,
    kg: harvest.kg,
    price_per_kg: harvest.pricePerKg,
    farmer_name: harvest.farmerName,
    farmer_name_bn: harvest.farmerNameBn,
    photo_url: uploadedPhotoUrl,
  });
  if (error) throw error;
  return uploadedPhotoUrl;
}

export async function deleteHarvestListing(harvestId: string): Promise<void> {
  const client = requireSupabase('farmer');
  const { error } = await client.from('harvests').delete().eq('id', harvestId);
  if (error) throw error;
}

export async function fetchBuyerOrders(): Promise<BuyerOrder[]> {
  const client = requireSupabase('buyer');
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
  const client = requireSupabase('buyer');
  const qrData = generateLotQrData({
    orderId: order.id,
    crop: order.title,
    kg: order.kg,
  });
  const lotCode = order.lotCode || qrData.lotCode;
  const qrPayload = order.qrPayload || qrData.qrPayload;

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
    lot_code: lotCode,
    qr_payload: qrPayload,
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
    lot_code: lotCode,
    qr_payload: qrPayload,
  });
}

export async function verifyBuyerOrderQr(orderId: string): Promise<string> {
  const client = requireSupabase('buyer');
  const verifiedAt = new Date().toISOString();
  const { error } = await client
    .from('buyer_orders')
    .update({ buyer_qr_verified: true, buyer_qr_verified_at: verifiedAt })
    .eq('id', orderId);
  if (error) throw error;
  return verifiedAt;
}

export async function assignFarmerOfferToOrder(params: {
  orderId: string;
  farmerName: string;
  farmerNameBn: string;
  total: number;
}): Promise<void> {
  const client = requireSupabase('buyer');
  const { error } = await client
    .from('buyer_orders')
    .update({
      farmer_name: params.farmerName,
      farmer_name_bn: params.farmerNameBn,
      total: params.total,
      stage: 'preparing',
    })
    .eq('id', params.orderId);
  if (error) throw error;

  await client
    .from('orders')
    .update({
      payout: Math.round(params.total * 0.88),
      status: 'pending',
    })
    .eq('id', `f-${params.orderId}`);
}

export async function updateOrderSchedule(
  role: UserRole,
  orderId: string,
  slotEn: string,
  slotBn: string
): Promise<void> {
  const client = requireSupabase(role);
  const canonicalId = getCanonicalOrderKey(orderId);
  const farmerOrderId = `f-${canonicalId}`;
  const riderTripId = `rt-${farmerOrderId}`;

  await client
    .from('orders')
    .update({ time: slotEn, time_bn: slotBn })
    .eq('id', farmerOrderId);

  await client
    .from('rider_trips')
    .update({ pickup_time: slotEn, pickup_time_bn: slotBn })
    .eq('id', riderTripId);

  await client
    .from('buyer_orders')
    .update({ slot: slotEn, slot_bn: slotBn })
    .eq('id', canonicalId);
}

export async function markBuyerOrderDelivered(orderId: string): Promise<void> {
  const client = requireSupabase('buyer');
  const { error } = await client
    .from('buyer_orders')
    .update({ status: 'completed', stage: 'delivered', eta_mins: 0 })
    .eq('id', orderId);
  if (error) throw error;
}

export async function fetchRiderTrips(): Promise<RiderTrip[]> {
  const client = requireSupabase('rider');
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
  const client = requireSupabase('rider');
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

export async function verifyRiderTripQr(tripId: string): Promise<string> {
  const client = requireSupabase('rider');
  const verifiedAt = new Date().toISOString();
  const { error } = await client
    .from('rider_trips')
    .update({ rider_qr_verified: true, rider_qr_verified_at: verifiedAt })
    .eq('id', tripId);
  if (error) throw error;

  const buyerOrderId = getCanonicalOrderKey(tripId);
  if (buyerOrderId !== tripId) {
    await client
      .from('buyer_orders')
      .update({ rider_qr_verified: true })
      .eq('id', buyerOrderId);
  }
  return verifiedAt;
}

export async function fetchReviews(
  role: UserRole = 'buyer',
  targetRole?: UserRole
): Promise<OrderReview[]> {
  const client = requireSupabase(role);
  let query = client
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false });
  if (targetRole) {
    query = query.eq('target_role', targetRole);
  }
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as DbReviewRow[]).map(mapReviewRow);
}

export async function submitReview(
  role: UserRole,
  input: Omit<OrderReview, 'id' | 'createdAt'>
): Promise<OrderReview> {
  const client = requireSupabase(role);
  const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { data, error } = await client
    .from('reviews')
    .insert({
      id,
      order_id: getCanonicalOrderKey(input.orderId),
      reviewer_role: input.reviewerRole,
      reviewer_name: input.reviewerName,
      target_role: input.targetRole,
      target_name: input.targetName,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      comment: input.comment.trim(),
    })
    .select()
    .single();
  if (error) throw error;
  return mapReviewRow(data as DbReviewRow);
}

export function subscribeToTableChanges(
  table: 'orders' | 'buyer_orders' | 'rider_trips' | 'harvests' | 'reviews',
  onChange: () => void,
  role: UserRole = 'farmer'
): () => void {
  const client = getSupabaseClient(role);
  if (!client) return () => {};
  const channel = client
    .channel(`realtime-${role}-${table}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

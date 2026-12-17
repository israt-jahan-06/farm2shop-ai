import { ImageSourcePropType } from 'react-native';

export type UserRole = 'farmer' | 'buyer' | 'rider';

export type AuthMode = 'login' | 'signup';

export type UserProfile = {
  id: string;
  role: UserRole;
  email: string;
  fullName: string;
  phone?: string | null;
  locationArea?: string | null;
  shopName?: string | null;
  vehicleInfo?: string | null;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  locationArea?: string;
  shopName?: string;
  vehicleInfo?: string;
};

export type Screen = 'home' | 'orders' | 'money' | 'help';

export type BuyerTab = 'home' | 'orders' | 'insights' | 'store';

export type RiderTab = 'trips' | 'route' | 'earnings';

export type RiderTripStage =
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'delivered';

export type RiderTrip = {
  id: string;
  code: string;
  crop: string;
  cropBn: string;
  kg: number;
  crates: number;
  fee: number;
  distanceKm: number;
  etaMins: number;
  farmerName: string;
  farmerNameBn: string;
  farmerPlace: string;
  farmerPlaceBn: string;
  buyerName: string;
  buyerNameBn: string;
  buyerPlace: string;
  buyerPlaceBn: string;
  pickupTime: string;
  pickupTimeBn: string;
  stage: RiderTripStage;
  productId: ProductId;
  lotCode?: string | null;
  qrPayload?: string | null;
  riderQrVerified?: boolean;
  riderQrVerifiedAt?: string | null;
};

export type BuyerOrderFlow =
  | 'list'
  | 'request'
  | 'match'
  | 'track'
  | 'receive'
  | 'supplier';

export type Language = 'en' | 'bn';

export type OrderStatus = 'pending' | 'accepted' | 'rejected';

export type ProductId = 'potato' | 'tomato' | 'onion' | 'eggplant';

export type ProductItem = {
  id: ProductId;
  number: number;
  name: string;
  nameBn: string;
  pricePerKg: number;
  image: ImageSourcePropType;
};

export type Order = {
  id: string;
  productId: ProductId;
  crop: string;
  cropBn: string;
  kg: number;
  payout: number;
  time: string;
  timeBn: string;
  shop: string;
  shopBn: string;
  status: OrderStatus;
  lotCode?: string | null;
  qrPayload?: string | null;
  farmerHandedOverAt?: string | null;
};

export type BuyerDeliveryStatus = 'active' | 'completed' | 'cancelled';

export type BuyerOrderStage = 'on_the_way' | 'preparing' | 'scheduled' | 'delivered' | 'cancelled';

export type BuyerOrder = {
  id: string;
  code: string;
  title: string;
  titleBn: string;
  kg: number;
  total: number;
  slot: string;
  slotBn: string;
  status: BuyerDeliveryStatus;
  stage: BuyerOrderStage;
  farmerName: string;
  farmerNameBn: string;
  etaMins: number;
  productId: ProductId;
  lotCode?: string | null;
  qrPayload?: string | null;
  riderQrVerified?: boolean;
  buyerQrVerified?: boolean;
  buyerQrVerifiedAt?: string | null;
};

export type FarmerMatch = {
  id: string;
  name: string;
  nameBn: string;
  rating: number;
  deliveries: number;
  distanceKm: number;
  crop: string;
  cropBn: string;
  kg: number;
  pricePerKg: number;
  selected: boolean;
  photoUrl?: string | null;
};

export type HarvestListing = {
  id: string;
  productId: ProductId;
  crop: string;
  cropBn: string;
  kg: number;
  pricePerKg: number;
  farmerName: string;
  farmerNameBn: string;
  photoUrl?: string | null;
  createdAt?: string;
};

export type OrderReview = {
  id: string;
  orderId: string;
  reviewerRole: UserRole;
  reviewerName: string;
  targetRole: UserRole;
  targetName: string;
  rating: number;
  comment: string;
  createdAt?: string;
};

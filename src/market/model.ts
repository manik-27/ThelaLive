export type Role = "customer" | "vendor" | "admin";
export type Actor = {
  email?: string;
  email_verified?: boolean;
  id: string;
  name: string;
  role: Role;
  address: string;
};
export type Vendor = {
  id: string;
  name: string;
  category: string;
  kind: string;
  area: string;
  status: string;
  online: boolean;
  lat: number | null;
  lng: number | null;
  ping: number | null;
  cap: number;
  rating: number | null;
};
export type Product = {
  id: number;
  vendor: string;
  name: string;
  price: number;
  unit: string;
  stock: number;
  initial: number;
  fresh_until: string;
  listed: number;
  picture: string;
  discount: number;
  deal_day: string;
  demand: number | null;
};
export type Hold = {
  id: number;
  buyer: string;
  vendor: string;
  product: number;
  name: string;
  qty: number;
  price: number;
  state: string;
  expires: number;
  finished: number | null;
};
export type Case = {
  id: number;
  vendor: string;
  kind: string;
  detail: string;
  evidence: string;
  response: string;
  decision: string;
};
export type Offer = {
  id: number;
  vendor: string;
  meeting: string;
  distance: number;
  minutes: number;
  amount: number;
  state: string;
};
export type Snapshot = {
  me: Actor;
  addresses: { id: number; label: string; address: string }[];
  vendors: Vendor[];
  products: Product[];
  holds: Hold[];
  items: { id: number; name: string }[];
  notes: { id: number; message: string }[];
  cases: Case[];
  offers: Offer[];
  audit: { detail: string }[];
  people: { id: string; name: string; role: Role; disabled: boolean }[];
  settings: { base: number; per_km: number; per_min: number };
  route?: { lat: number; lng: number; end_lat: number; end_lng: number };
  now: number;
};
export type Fields = Record<string, string | number | boolean>;
export type Repository = {
  read(): Promise<Snapshot>;
  act(action: string, fields: Fields): Promise<string>;
};

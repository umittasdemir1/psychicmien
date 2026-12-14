/**
 * Raw Etsy Open API v3 shapes — a deliberately partial subset of fields we use.
 * Every field is optional in the official schema (verified via Etsy Dev MCP, 2026-11-15),
 * so every field here is optional and nullable. Parse through `parse.ts`; never trust shape.
 */
import type { RawMoney } from "./money";

export interface RawTransactionVariation {
  property_id?: number | null;
  value_id?: number | null;
  formatted_name?: string | null;
  formatted_value?: string | null;
  question_id?: number | null;
  mime_type?: string | null;
}

export interface RawTransaction {
  transaction_id?: number | null;
  receipt_id?: number | null;
  listing_id?: number | null;
  product_id?: number | null;
  title?: string | null;
  quantity?: number | null;
  sku?: string | null;
  is_digital?: boolean | null;
  price?: RawMoney | null;
  shipping_cost?: RawMoney | null;
  variations?: RawTransactionVariation[] | null;
  created_timestamp?: number | null;
  paid_timestamp?: number | null;
  shipped_timestamp?: number | null;
  expected_ship_date?: number | null;
}

export interface RawShipment {
  receipt_shipping_id?: number | null;
  shipment_notification_timestamp?: number | null;
  carrier_name?: string | null;
  tracking_code?: string | null;
}

export type RawReceiptStatus =
  | "paid"
  | "completed"
  | "open"
  | "payment processing"
  | "canceled"
  | "fully refunded"
  | "partially refunded";

export interface RawReceipt {
  receipt_id?: number | null;
  receipt_type?: number | null;
  buyer_user_id?: number | null;
  buyer_email?: string | null;
  name?: string | null;
  first_line?: string | null;
  second_line?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country_iso?: string | null;
  formatted_address?: string | null;
  status?: string | null;
  message_from_buyer?: string | null;
  message_from_seller?: string | null;
  is_paid?: boolean | null;
  is_shipped?: boolean | null;
  is_gift?: boolean | null;
  gift_message?: string | null;
  created_timestamp?: number | null;
  updated_timestamp?: number | null;
  grandtotal?: RawMoney | null;
  subtotal?: RawMoney | null;
  total_price?: RawMoney | null;
  total_shipping_cost?: RawMoney | null;
  total_tax_cost?: RawMoney | null;
  total_vat_cost?: RawMoney | null;
  discount_amt?: RawMoney | null;
  shipments?: RawShipment[] | null;
  transactions?: RawTransaction[] | null;
}

export interface RawPaged<T> {
  count?: number | null;
  results?: T[] | null;
}

export interface RawListing {
  listing_id?: number | null;
  shop_id?: number | null;
  title?: string | null;
  state?: string | null;
  url?: string | null;
  quantity?: number | null;
  price?: RawMoney | null;
  is_personalizable?: boolean | null;
  is_digital?: boolean | null;
  type?: string | null;
  tags?: string[] | null;
  updated_timestamp?: number | null;
  last_modified_timestamp?: number | null;
  description?: string | null;
  materials?: string[] | null;
  skus?: string[] | null;
  views?: number | null;
  num_favorers?: number | null;
  has_variations?: boolean | null;
  listing_type?: string | null;
  images?: RawListingImage[] | null;
}

export interface RawListingImage {
  listing_image_id?: number | null;
  rank?: number | null;
  url_fullxfull?: string | null;
}

export interface RawMe {
  user_id?: number | null;
  shop_id?: number | null;
}

export interface RawShop {
  shop_id?: number | null;
  user_id?: number | null;
  shop_name?: string | null;
  currency_code?: string | null;
}

export interface RawReview {
  shop_id?: number | null;
  listing_id?: number | null;
  transaction_id?: number | null;
  buyer_user_id?: number | null;
  rating?: number | null;
  review?: string | null;
  language?: string | null;
  image_url_fullxfull?: string | null;
  created_timestamp?: number | null;
  updated_timestamp?: number | null;
}

export interface RawPayment {
  payment_id?: number | null;
  receipt_id?: number | null;
  amount_gross?: RawMoney | null;
  amount_fees?: RawMoney | null;
  amount_net?: RawMoney | null;
  posted_gross?: RawMoney | null;
  posted_fees?: RawMoney | null;
  posted_net?: RawMoney | null;
  adjusted_gross?: RawMoney | null;
  adjusted_fees?: RawMoney | null;
  adjusted_net?: RawMoney | null;
  status?: string | null;
  /** The payment's own currency (the payout currency, e.g. TRY). */
  currency?: string | null;
  shop_currency?: string | null;
  buyer_currency?: string | null;
}

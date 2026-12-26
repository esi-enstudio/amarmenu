export type Membership = {
  id?: string;
  role: string;
  status: string;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
    logo_path?: string | null;
    cover_path?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    status: string;
    timezone?: string;
    currency?: string;
    subscription_plan_id?: string | null;
    subscription_expires_at?: string | null;
  };
};

export type MeUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  is_super_admin: boolean;
  status?: string;
  last_login_at?: string | null;
};

export type OrderItem = {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  special_instructions?: string | null;
  unavailable?: boolean;
  preparation_status?: string;
  served_quantity?: number;
  serving_status?: string;
  kitchen_tasks?: KitchenTask[];
};

export type OrderItemException = {
  id: string;
  order_item_id: string;
  reason: string;
  consent_method: 'phone' | 'in_person';
  removed_amount: string;
  subtotal_before: string;
  subtotal_after: string;
  total_before: string;
  total_after: string;
  actor: { id: string; name: string } | null;
  created_at: string | null;
};

export type KitchenTask = {
  id: string;
  station_name: string;
  status: string;
};

export type Order = {
  id: string;
  order_number: string;
  status: string;
  kitchen_status: string;
  payment_status: string;
  fulfillment_type: string;
  table: { id: string; name: string; code: string; status?: string } | null;
  customer_name: string | null;
  customer_phone?: string | null;
  note?: string | null;
  currency: string;
  subtotal: string;
  total: string;
  tracking_token?: string;
  items?: OrderItem[];
  exceptions?: OrderItemException[];
  placed_at: string | null;
};

export type Category = {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

export type Product = {
  id: string;
  menu_category_id: string;
  name: string;
  description: string | null;
  price: string;
  currency: string;
  image_path: string | null;
  images?: ProductImage[];
  is_variable?: boolean;
  variants?: ProductVariant[];
  is_available: boolean;
  sort_order: number;
  rating_average?: number | null;
  rating_count?: number;
};

export type ProductSummary = {
  product_count: number;
  max_sort_order: number;
  category_counts: Record<string, number>;
};

export type CategorySummary = {
  category_count: number;
  max_sort_order: number;
};

export type OrderOverview = {
  today_orders: number;
  today_revenue: number;
  average_order_value: number;
  total_orders: number;
  non_cancelled_count: number;
  pending_count: number;
  status_counts: Record<string, number>;
  day_counts: Array<{ date: string; count: number }>;
  recent_orders: Order[];
};

export type MemberSummary = {
  total_members: number;
  active_members: number;
};

export type ProductReview = {
  id: string;
  reviewer_name: string | null;
  rating: number;
  comment: string | null;
  created_at: string | null;
};

export type ProductReviewMeta = {
  per_page: number;
  next_cursor: string | null;
  prev_cursor: string | null;
  has_more: boolean;
};

export type ProductVariant = {
  id: string;
  name: string;
  price: string;
  sort_order: number;
};

export type ProductImage = {
  id: string | null;
  image_path: string;
  is_primary: boolean;
};

export type RestaurantTable = {
  id: string;
  restaurant_id: string;
  name: string;
  code: string;
  is_active: boolean;
  status: string;
  created_at: string;
  updated_at: string;
};

export type TableBillOrder = {
  id: string;
  order_id: string;
  order_number: string;
  order_status: string;
  payment_status: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  total: string;
  paid_amount: string;
  due_amount: string;
  attached_at: string | null;
};

export type TableBill = {
  id: string;
  restaurant_id: string;
  restaurant_table_id: string;
  table: RestaurantTable | null;
  currency: string;
  status: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  total: string;
  paid_amount: string;
  due_amount: string;
  orders: TableBillOrder[];
  created_at: string | null;
  updated_at: string | null;
};

export type TableBillSummary = Omit<TableBill, 'orders'> & {
  orders_count: number;
};

export type CounterPayment = {
  id: string;
  table_bill_id: string;
  restaurant_table_id: string;
  currency: string;
  method: string;
  amount: string;
  reference: string | null;
  notes: string | null;
  recorded_by: { id: string; name: string } | null;
  allocations: PaymentAllocation[];
  bill: TableBillSummary | null;
  created_at: string | null;
};

export type PaymentAllocation = {
  id: string;
  counter_payment_id: string;
  table_bill_order_id: string;
  order_id: string;
  table_bill_id: string;
  restaurant_table_id: string;
  currency: string;
  amount: string;
};

export type RefundRequest = {
  id: string;
  payment_allocation_id: string;
  counter_payment_id: string;
  order_id: string;
  table_bill_id: string;
  amount: string;
  reason: string;
  status: string;
  requested_by: { id: string; name: string };
  reviewed_by: { id: string; name: string } | null;
  decision_reason: string | null;
  refund: {
    id: string;
    payment_allocation_id: string;
    counter_payment_id: string;
    order_id: string;
    table_bill_id: string;
    amount: string;
    approved_by: { id: string; name: string };
    recorded_by: { id: string; name: string };
    created_at: string | null;
  } | null;
  created_at: string | null;
  reviewed_at: string | null;
};

export type PaymentAdjustment = {
  id: string;
  counter_payment_id: string;
  payment_allocation_id: string;
  order_id: string;
  table_bill_id: string;
  amount: string;
  reason: string;
  recorded_by: { id: string; name: string };
  created_at: string | null;
};

export type TableBillEligibleOrder = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  table: RestaurantTable | null;
  currency: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  total: string;
  placed_at: string | null;
};

export type PublicOrderTracking = {
  order_number: string;
  restaurant_slug: string | null;
  status: string;
  payment_status: string;
  fulfillment_type: 'dine_in' | 'takeaway';
  table: { name: string; code: string; status?: string } | null;
  customer_name: string | null;
  currency: string;
  subtotal: string;
  total: string;
  items: OrderItem[];
  placed_at: string | null;
};

export type ReceiptSnapshot = {
  restaurant_name: string;
  order_number: string;
  table_name: string | null;
  currency: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  total: string;
  items: Array<{
    product_name: string;
    quantity: number;
    served_quantity: number;
    unit_price: string;
    line_total: string;
    special_instructions: string | null;
  }>;
  payments: Array<{
    method: string;
    amount: string;
    paid_at: string | null;
  }>;
  issued_at: string;
};

export type OrderReceipt = {
  id: string;
  receipt_number: string;
  order_id: string;
  order_number: string;
  table_bill_id: string | null;
  currency: string;
  snapshot: ReceiptSnapshot;
  issued_at: string;
};

export type TableBillReceipt = {
  receipt_number: string;
  restaurant_name: string;
  table_name: string | null;
  currency: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  total: string;
  orders: ReceiptSnapshot[];
  issued_at: string;
};

export type FinancialReportSummary = {
  range_days: number;
  period_start: string;
  period_end: string;
  currency: string;
  completed_orders: number;
  gross_sales: string;
  collections: string;
  outstanding_due: string;
  total_refunds: string;
  net_sales: string;
  discount_amount: string;
  tax_amount: string;
  service_charge_amount: string;
};

export type Member = {
  id: string;
  restaurant_id: string;
  role: string;
  status: string;
  invitation_pending?: boolean;
  user?: { id: string; name?: string; email: string; phone?: string | null };
};

export type SubscriptionPlan = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  currency: string;
  billing_period: string;
  max_products: number | null;
  max_tables: number | null;
  max_staff: number | null;
  max_images_per_product: number;
  features: string[];
  feature_flags: Record<string, boolean>;
  is_active: boolean;
  sort_order: number;
  restaurants_count: number;
  created_at?: string;
  updated_at?: string;
};

export type PlatformSettings = {
  bkash_number: string | null;
  nagad_number: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_branch: string | null;
  routing_number: string | null;
  payment_instructions: string | null;
  require_manual_approval: boolean;
  default_subscription_plan_id: string | null;
  default_currency: string;
  default_timezone: string;
  support_email: string | null;
};

export type SubscriptionPaymentAccounts = {
  bkash: { account_number: string | null } | null;
  nagad: { account_number: string | null } | null;
  bank_transfer: {
    bank_name: string | null;
    account_name: string | null;
    account_number: string | null;
    branch: string | null;
    routing_number: string | null;
  } | null;
  payment_instructions: string | null;
};

export type SubscriptionPayment = {
  id: string;
  restaurant_id: string;
  subscription_plan_id: string | null;
  method: string;
  transaction_id: string;
  sender_reference: string;
  amount: string;
  currency: string;
  status: string;
  notes: string | null;
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  restaurant?: { id: string; name: string; slug: string } | null;
  plan?: SubscriptionPlan | null;
  reviewer?: { id: string; name: string; email: string } | null;
  created_at: string;
  updated_at: string;
};

export type PlatformUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  is_super_admin: boolean;
  status: string;
  last_login_at: string | null;
  created_at: string;
  memberships: Array<{
    id: string;
    restaurant_id: string;
    role: string;
    status: string;
    restaurant: { id: string; name: string; slug: string } | null;
  }>;
};

export type AuditLogRow = {
  id: string;
  restaurant_id: string | null;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
  actor: { id: string; name: string; email: string } | null;
  restaurant: { id: string; name: string; slug: string } | null;
};

export type PlatformNotification = {
  id: string;
  type: string;
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_slug: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_phone: string | null;
  registered_at: string | null;
  payment_id?: string | null;
  plan_name?: string | null;
  amount?: string | null;
  currency?: string | null;
  method?: string | null;
  transaction_id?: string | null;
  sender_reference?: string | null;
  submitted_at?: string | null;
  created_at: string | null;
  read_at: string | null;
};

export type PlatformNotificationsData = {
  items: PlatformNotification[];
  unread_count: number;
};

export type RestaurantNotification = {
  id: string;
  type: string;
  restaurant_id: string;
  restaurant_name: string;
  payment_id?: string | null;
  plan_name?: string | null;
  amount?: string | null;
  currency?: string | null;
  method?: string | null;
  transaction_id?: string | null;
  review_notes?: string | null;
  rejection_reason?: string | null;
  order_id?: string | null;
  order_number?: string | null;
  fulfillment_type?: string | null;
  table_name?: string | null;
  customer_name?: string | null;
  items_count?: number | null;
  total?: string | null;
  status?: string | null;
  placed_at?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  subscription_expires_at?: string | null;
  days_remaining?: number | null;
  reminder_key?: string | null;
  created_at: string | null;
  read_at: string | null;
};

export type RestaurantNotificationsData = {
  items: RestaurantNotification[];
  unread_count: number;
};

export type Restaurant = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_path?: string | null;
  cover_path?: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: string;
  timezone: string;
  currency: string;
  subscription_plan_id?: string | null;
  subscription_expires_at?: string | null;
  subscription_plan?: SubscriptionPlan | null;
  approved_at: string | null;
  created_at?: string | null;
};

export type PlatformOverview = {
  total_restaurants: number;
  restaurant_counts: Record<string, number>;
  pending_payments: number;
  active_plans: number;
  total_users: number;
  recent_restaurants: Restaurant[];
};

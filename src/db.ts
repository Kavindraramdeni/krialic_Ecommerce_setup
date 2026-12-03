import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import crypto from "crypto";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.");
}

export const supabase = createClient(supabaseUrl, supabaseKey);

export async function getOrders() {
  const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
  if (error) console.error('getOrders error:', error);
  return (data || []).map(order => ({
    id: order.id,
    status: order.status,
    cart: order.cart_json,
    shippingDetails: order.shipping_json,
    trackingNumber: order.tracking_number,
    courierName: order.courier_name,
    shipmentId: order.shipment_id || order.totals_json?.shipmentId || null,
    shiprocketOrderId: order.shiprocket_order_id || order.totals_json?.shiprocketOrderId || null,
    shiprocketLabelUrl: order.shiprocket_label_url || order.totals_json?.shiprocketLabelUrl || null,
    deliveryEstimate: order.delivery_estimate,
    transactionId: order.transaction_id,
    grandTotal: order.totals_json?.grandTotal,
    subtotal: order.totals_json?.subtotal,
    bulkDiscount: order.totals_json?.bulkDiscount,
    deliveryCharge: order.totals_json?.deliveryCharge,
    couponDiscount: order.totals_json?.couponDiscount || 0,
    giftWrapFee: order.totals_json?.giftWrapFee || 0,
    isTest: Boolean(order.is_test || order.totals_json?.isTest || String(order.id).startsWith('TEST-')),
    pickupScheduled: Boolean(order.totals_json?.pickupScheduled),
    pickupToken: order.totals_json?.pickupToken || null,
    deliveryProofUrl: order.totals_json?.deliveryProofUrl || null,
    history: order.history_json || [],
    createdAt: order.created_at
  }));
}

export async function getOrderByTransactionId(transactionId: string) {
  if (!transactionId) return null;
  const { data, error } = await supabase.from('orders').select('*').eq('transaction_id', transactionId).maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    status: data.status,
    cart: data.cart_json,
    shippingDetails: data.shipping_json,
    trackingNumber: data.tracking_number,
    courierName: data.courier_name,
    shipmentId: data.shipment_id || data.totals_json?.shipmentId || null,
    shiprocketOrderId: data.shiprocket_order_id || data.totals_json?.shiprocketOrderId || null,
    shiprocketLabelUrl: data.shiprocket_label_url || data.totals_json?.shiprocketLabelUrl || null,
    deliveryEstimate: data.delivery_estimate,
    transactionId: data.transaction_id,
    grandTotal: data.totals_json?.grandTotal,
    subtotal: data.totals_json?.subtotal,
    bulkDiscount: data.totals_json?.bulkDiscount,
    deliveryCharge: data.totals_json?.deliveryCharge,
    couponDiscount: data.totals_json?.couponDiscount || 0,
    giftWrapFee: data.totals_json?.giftWrapFee || 0,
    isTest: Boolean(data.is_test || data.totals_json?.isTest || String(data.id).startsWith('TEST-')),
    pickupScheduled: Boolean(data.totals_json?.pickupScheduled),
    pickupToken: data.totals_json?.pickupToken || null,
    deliveryProofUrl: data.totals_json?.deliveryProofUrl || null,
    history: data.history_json || [],
    createdAt: data.created_at
  };
}

export async function getOrderById(orderId: string) {
  if (!orderId) return null;
  const { data, error } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    status: data.status,
    cart: data.cart_json,
    shippingDetails: data.shipping_json,
    trackingNumber: data.tracking_number,
    courierName: data.courier_name,
    shipmentId: data.shipment_id || data.totals_json?.shipmentId || null,
    shiprocketOrderId: data.shiprocket_order_id || data.totals_json?.shiprocketOrderId || null,
    shiprocketLabelUrl: data.shiprocket_label_url || data.totals_json?.shiprocketLabelUrl || null,
    deliveryEstimate: data.delivery_estimate,
    transactionId: data.transaction_id,
    grandTotal: data.totals_json?.grandTotal,
    subtotal: data.totals_json?.subtotal,
    bulkDiscount: data.totals_json?.bulkDiscount,
    deliveryCharge: data.totals_json?.deliveryCharge,
    couponDiscount: data.totals_json?.couponDiscount || 0,
    giftWrapFee: data.totals_json?.giftWrapFee || 0,
    isTest: Boolean(data.is_test || data.totals_json?.isTest || String(data.id).startsWith('TEST-')),
    pickupScheduled: Boolean(data.totals_json?.pickupScheduled),
    pickupToken: data.totals_json?.pickupToken || null,
    deliveryProofUrl: data.totals_json?.deliveryProofUrl || null,
    history: data.history_json || [],
    createdAt: data.created_at
  };
}

export async function saveOrder(order: any) {
  // Idempotency check: If an order with this transactionId already exists, do not recreate or decrement stock
  if (order.transactionId) {
    const existing = await getOrderByTransactionId(order.transactionId);
    if (existing) {
      return { order: existing, isDuplicate: true };
    }
  }

  const completeTotals = {
    grandTotal: order.grandTotal,
    subtotal: order.subtotal,
    bulkDiscount: order.bulkDiscount || 0,
    deliveryCharge: order.deliveryCharge || 0,
    couponDiscount: order.couponDiscount || 0,
    giftWrapFee: order.giftWrapFee || 0,
    shipmentId: order.shipmentId || null,
    shiprocketOrderId: order.shiprocketOrderId || null,
    shiprocketLabelUrl: order.shiprocketLabelUrl || null
  };

  const coreInsertPayload = {
    id: order.id,
    status: order.status,
    cart_json: order.cart,
    shipping_json: order.shippingDetails,
    tracking_number: order.trackingNumber || 'UNASSIGNED',
    courier_name: order.courierName || 'Shiprocket',
    delivery_estimate: order.deliveryEstimate || '3-5 Business Days',
    transaction_id: order.transactionId,
    totals_json: completeTotals,
    history_json: order.history || [],
    created_at: order.createdAt || new Date().toISOString()
  };

  let insertRes = await supabase.from('orders').insert({
    ...coreInsertPayload,
    shipment_id: order.shipmentId || null,
    shiprocket_label_url: order.shiprocketLabelUrl || null
  }).select().maybeSingle();

  if (insertRes.error && insertRes.error.message && (
    insertRes.error.message.includes('column') ||
    insertRes.error.message.includes('schema cache')
  )) {
    insertRes = await supabase.from('orders').insert(coreInsertPayload).select().maybeSingle();
  }

  const { data, error } = insertRes;

  if (error) {
    // If conflict on transaction_id, fetch and verify existing order
    console.warn('saveOrder insert notice:', error.message);
    if (order.transactionId) {
      const existing = await getOrderByTransactionId(order.transactionId);
      if (existing) return { order: existing, isDuplicate: true };
    }
    // If conflict on order id, fetch and verify existing order
    const existingById = await getOrderById(order.id);
    if (existingById) return { order: existingById, isDuplicate: true };

    // Otherwise, fail loudly to prevent ghost orders where payment was captured but order was not persisted
    throw new Error(`CRITICAL: Order persistence failed in database: ${error.message}`);
  }

  // Deduct inventory only on successful first-time insert with verified ledger record
  if (Array.isArray(order.cart)) {
    // 1. Attempt atomic PostgreSQL RPC deduction first (row locks + transactional ledger insert)
    let rpcSucceeded = false;
    try {
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('deduct_inventory_atomic', {
        p_order_id: order.id,
        p_items: order.cart
      });
      if (!rpcErr && rpcRes?.success) {
        rpcSucceeded = true;
      } else if (rpcErr && !rpcErr.message.includes('function') && !rpcErr.message.includes('does not exist')) {
        // If RPC failed due to insufficient stock or logic error, fail loudly!
        throw new Error(`CRITICAL: Inventory deduction failed: ${rpcErr.message}`);
      }
    } catch (rpcEx: any) {
      if (rpcEx.message?.includes('CRITICAL:')) throw rpcEx;
      // RPC function might not yet be installed in remote instance; fall back to verified client ledger check
    }

    // 2. Client-side verified ledger check fallback
    if (!rpcSucceeded) {
      for (const item of order.cart) {
        const shapeId = item.shapeId || 'custom';
        const qtyToDeduct = item.quantity || 1;

        try {
          // Check if movement was already recorded for this order and item
          const { data: existingMovement, error: movementErr } = await supabase
            .from('inventory_movements')
            .select('id')
            .eq('order_id', order.id)
            .eq('product_id', shapeId)
            .eq('movement_type', 'ORDER_DEDUCT')
            .maybeSingle();

          const tableMissing = (movementErr && (
            movementErr.message.includes('schema cache') ||
            movementErr.message.includes('not find') ||
            movementErr.message.includes('does not exist')
          ));

          if (!existingMovement && !tableMissing) {
            // Verify current stock level before decrementing
            const { data: prod, error: prodErr } = await supabase.from('products').select('stock').eq('id', shapeId).maybeSingle();
            if (prodErr) {
              console.error(`Failed to verify stock for ${shapeId}:`, prodErr);
            } else if (prod && typeof prod.stock === 'number' && prod.stock < qtyToDeduct) {
              throw new Error(`CRITICAL: Insufficient inventory for product ${shapeId}. Available: ${prod.stock}, Requested: ${qtyToDeduct}`);
            }

            // Record ledger entry
            const { error: ledgerErr } = await supabase.from('inventory_movements').insert({
              order_id: order.id,
              product_id: shapeId,
              quantity_changed: -qtyToDeduct,
              movement_type: 'ORDER_DEDUCT'
            });

            if (ledgerErr) {
              if (
                ledgerErr.message.includes('schema cache') ||
                ledgerErr.message.includes('not find') ||
                ledgerErr.message.includes('does not exist')
              ) {
                console.warn(`inventory_movements table not present in schema cache, skipping ledger:`, ledgerErr.message);
              } else {
                throw new Error(`CRITICAL: Failed to record inventory movement ledger for order ${order.id}: ${ledgerErr.message}`);
              }
            }

            // Decrement product stock safely
            if (prod && typeof prod.stock === 'number') {
              const newStock = Math.max(0, prod.stock - qtyToDeduct);
              const { error: updateErr } = await supabase.from('products').update({ stock: newStock }).eq('id', shapeId);
              if (updateErr) {
                console.warn(`Failed to update product stock for ${shapeId}:`, updateErr.message);
              }
            }
          } else if (tableMissing) {
            // Fallback: Decrement product stock directly if table exists
            const { data: prod } = await supabase.from('products').select('stock').eq('id', shapeId).maybeSingle();
            if (prod && typeof prod.stock === 'number') {
              const newStock = Math.max(0, prod.stock - qtyToDeduct);
              await supabase.from('products').update({ stock: newStock }).eq('id', shapeId);
            }
          }
        } catch (invErr: any) {
          if (invErr.message?.includes('CRITICAL: Insufficient inventory')) {
            throw invErr;
          }
          console.warn(`Inventory deduction non-fatal notice for ${shapeId}:`, invErr?.message);
        }
      }
    }
  }

  // Automatically initialize production jobs queue for factory UV printing & cutting
  if (Array.isArray(order.cart)) {
    for (let idx = 0; idx < order.cart.length; idx++) {
      const item = order.cart[idx];
      try {
        const crop = item.cropSpec || {};
        const realObjectKey = item.originalObjectKey || item.objectKey || null;
        // Never enqueue a fake placeholder as if it were a real print asset
        await supabase.from('production_jobs').insert({
          order_id: order.id,
          item_index: idx,
          shape_id: item.shapeId || 'custom',
          quantity: item.quantity || 1,
          photo_object_key: realObjectKey,
          photo_bucket: realObjectKey ? 'customer-photos' : null,
          crop_scale: crop.scale || item.photoScale || 1.0,
          crop_pan_x: crop.panX || item.photoPanX || 0,
          crop_pan_y: crop.panY || item.photoPanY || 0,
          status: 'QUEUED'
        });
      } catch (jobErr) {
        console.warn("Production job creation notice:", jobErr);
      }
    }
  }

  return { order, isDuplicate: false };
}

/**
 * Update an existing order row (status changes, shipping updates, history appends, etc.)
 * This is intentionally separate from saveOrder() which handles first-time creation only.
 * Throws if the Supabase update fails so callers can surface real errors to admins.
 */
export async function updateOrder(order: any) {
  if (!order.id) throw new Error('updateOrder: order.id is required');

  const completeTotals = {
    grandTotal: order.grandTotal,
    subtotal: order.subtotal,
    bulkDiscount: order.bulkDiscount || 0,
    deliveryCharge: order.deliveryCharge || 0,
    couponDiscount: order.couponDiscount || 0,
    giftWrapFee: order.giftWrapFee || 0,
    shipmentId: order.shipmentId ?? null,
    shiprocketOrderId: order.shiprocketOrderId ?? null,
    shiprocketLabelUrl: order.shiprocketLabelUrl ?? null,
  };

  const coreUpdate: any = {
    status: order.status,
    cart_json: order.cart,
    tracking_number: order.trackingNumber ?? null,
    courier_name: order.courierName ?? null,
    delivery_estimate: order.deliveryEstimate ?? null,
    totals_json: completeTotals,
    history_json: order.history,
  };

  let updateRes = await supabase
    .from('orders')
    .update({
      ...coreUpdate,
      shipment_id: order.shipmentId ?? null,
      shiprocket_order_id: order.shiprocketOrderId ?? null,
      shiprocket_label_url: order.shiprocketLabelUrl ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id)
    .select()
    .maybeSingle();

  if (updateRes.error && updateRes.error.message && (
    updateRes.error.message.includes('column') ||
    updateRes.error.message.includes('schema cache')
  )) {
    updateRes = await supabase
      .from('orders')
      .update(coreUpdate)
      .eq('id', order.id)
      .select()
      .maybeSingle();
  }

  const { data, error } = updateRes;

  if (error) {
    throw new Error(`CRITICAL: updateOrder failed for ${order.id}: ${error.message}`);
  }
  return data;
}

export async function saveCheckoutSession(session: any) {
  const { error } = await supabase.from('checkout_sessions').upsert({
    id: session.id,
    razorpay_order_id: session.razorpayOrderId,
    cart_json: session.cart,
    shipping_json: session.shippingDetails || {},
    totals_json: session.totals,
    accepted_policies: session.acceptedPolicies ? 1 : 0,
    created_at: session.createdAt
  });
  // Throw loudly so checkout aborts before presenting a payment order to the customer.
  // A missing session means a successful payment cannot be recovered into an order.
  if (error) {
    throw new Error(`Checkout session could not be saved — payment order not created. DB error: ${error.message}`);
  }
}

export async function getCheckoutSession(razorpayOrderId: string) {
  const { data, error } = await supabase.from('checkout_sessions').select('*').eq('razorpay_order_id', razorpayOrderId).single();
  if (error || !data) return null;
  return {
    id: data.id,
    razorpayOrderId: data.razorpay_order_id,
    cart: data.cart_json,
    shippingDetails: data.shipping_json,
    totals: data.totals_json,
    acceptedPolicies: Boolean(data.accepted_policies),
    createdAt: data.created_at,
  };
}

export async function savePaymentEvent(event: any) {
  const { error } = await supabase.from('payment_events').insert({
    id: event.id,
    provider: event.provider,
    event_type: event.eventType,
    external_payment_id: event.externalPaymentId,
    external_order_id: event.externalOrderId,
    payload_json: event.payload,
    processed_at: event.processedAt
  });
  if (error) console.error('savePaymentEvent error:', error);
}

export async function generateOrderId(prefix = "KRIA-ORD"): Promise<string> {
  // 1. Try atomic PostgreSQL sequence function first (collision-free & race-proof)
  try {
    const { data, error } = await supabase.rpc('next_order_id', { prefix });
    if (!error && data && typeof data === 'string') {
      return data;
    }
  } catch (rpcErr) {
    // Fall back to robust client-side generator if RPC function not yet applied in Supabase
  }

  // 2. Safe fallback using high-entropy crypto UUID + date stamp
  const now = new Date();
  const datePart = now.toISOString().slice(2, 10).replace(/-/g, "");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const randomPart = crypto.randomInt(1000, 10_000);
    const orderId = `${prefix}-${datePart}-${randomPart}`;
    const { data } = await supabase.from('orders').select('id').eq('id', orderId).maybeSingle();
    if (!data) return orderId;
  }
  return `${prefix}-${datePart}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function getBusinessSettings() {
  const { data, error } = await supabase.from('business_settings').select('*');
  if (error) console.error('getBusinessSettings error:', error);
  const settings: Record<string, string> = {};
  for (const row of (data || [])) {
    settings[row.key] = row.value;
  }
  return settings;
}

export async function getWarehouse(id?: string) {
  if (id) {
    const { data, error } = await supabase.from('warehouses').select('*').eq('id', id).maybeSingle();
    if (!error && data) return data;
  }
  return await getDefaultWarehouse();
}

export async function getDefaultWarehouse() {
  const { data, error } = await supabase.from('warehouses').select('*').eq('is_default', 1).maybeSingle();
  if (error || !data) {
    // If no warehouse marked is_default=1, return first available
    const { data: first } = await supabase.from('warehouses').select('*').limit(1).maybeSingle();
    return first || {
      id: "wh_default",
      name: "KRIA Production Hub",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500085",
      shiprocket_pickup_name: "Primary_Hyderabad_500085"
    };
  }
  return data;
}

export async function getProducts() {
  const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false });
  if (error) console.error('getProducts error:', error);
  return data || [];
}

export async function getReviews() {
  const { data, error } = await supabase.from('reviews').select('*').eq('is_approved', 1).order('created_at', { ascending: false });
  if (error) console.error('getReviews error:', error);
  return data || [];
}

export async function getCoupons() {
  const { data, error } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
  if (error) console.error('getCoupons error:', error);
  return data || [];
}

export async function getBanners() {
  const { data, error } = await supabase.from('banners').select('*').order('created_at', { ascending: false });
  if (error) console.error('getBanners error:', error);
  return data || [];
}

export async function createB2BEnquiry(enquiry: {
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  estimatedQuantity: number;
  preferredShapes?: string[];
  customNotes?: string;
}) {
  const { data, error } = await supabase.from('b2b_enquiries').insert({
    company_name: enquiry.companyName,
    contact_person: enquiry.contactPerson,
    email: enquiry.email,
    phone: enquiry.phone,
    estimated_quantity: enquiry.estimatedQuantity || 5,
    preferred_shapes: enquiry.preferredShapes || [],
    custom_notes: enquiry.customNotes || '',
    status: 'PENDING'
  }).select().single();

  if (error) {
    console.error('createB2BEnquiry error:', error);
    throw error;
  }
  return data;
}

export async function getB2BEnquiries() {
  const { data, error } = await supabase.from('b2b_enquiries').select('*').order('created_at', { ascending: false });
  if (error) console.error('getB2BEnquiries error:', error);
  return data || [];
}

export async function createProductionJob(job: {
  orderId: string;
  itemIndex: number;
  shapeId: string;
  quantity: number;
  photoObjectKey: string;
  photoBucket?: string;
  cropScale?: number;
  cropPanX?: number;
  cropPanY?: number;
}) {
  const { data, error } = await supabase.from('production_jobs').insert({
    order_id: job.orderId,
    item_index: job.itemIndex,
    shape_id: job.shapeId,
    quantity: job.quantity,
    photo_object_key: job.photoObjectKey,
    photo_bucket: job.photoBucket || 'customer-photos',
    crop_scale: job.cropScale || 1.0,
    crop_pan_x: job.cropPanX || 0,
    crop_pan_y: job.cropPanY || 0,
    status: 'QUEUED'
  }).select().single();

  if (error) {
    console.error('createProductionJob error:', error);
    throw error;
  }
  return data;
}

export async function getProductionJobs(orderId?: string) {
  let query = supabase.from('production_jobs').select('*').order('created_at', { ascending: false });
  if (orderId) query = query.eq('order_id', orderId);
  const { data, error } = await query;
  if (error) {
    console.error('getProductionJobs error:', error);
    throw error;
  }
  return data || [];
}

export async function updateProductionJobStatus(jobId: string, newStatus: string, updatedBy = "Admin") {
  const STAGE_ORDER = ['QUEUED', 'PRINTING', 'LASER_CUT', 'QUALITY_CHECK', 'PACKED'];
  if (!STAGE_ORDER.includes(newStatus)) {
    throw new Error(`Invalid stage '${newStatus}'. Allowed: ${STAGE_ORDER.join(', ')}`);
  }

  // Fetch current stage to validate allowed forward transition
  const { data: currentJob, error: fetchErr } = await supabase
    .from('production_jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (fetchErr || !currentJob) {
    throw new Error(`Production job '${jobId}' not found.`);
  }

  const currentIndex = STAGE_ORDER.indexOf(currentJob.status);
  const nextIndex = STAGE_ORDER.indexOf(newStatus);

  // Prevent moving backward (e.g. from PACKED back to QUEUED)
  if (nextIndex < currentIndex) {
    throw new Error(`Invalid regression: cannot move job backwards from '${currentJob.status}' to '${newStatus}'.`);
  }

  // Prevent jumping directly to PACKED without passing QUALITY_CHECK
  if (newStatus === 'PACKED' && currentJob.status !== 'QUALITY_CHECK') {
    throw new Error(`Cannot mark job as PACKED before completing QUALITY_CHECK.`);
  }

  const { data, error } = await supabase
    .from('production_jobs')
    .update({ 
      status: newStatus, 
      updated_at: new Date().toISOString(),
      last_updated_by: updatedBy
    })
    .eq('id', jobId)
    .select()
    .single();

  if (error) {
    console.error('updateProductionJobStatus error:', error);
    throw error;
  }
  return data;
}

/**
 * Checks whether all items in the given cart have adequate stock available.
 * Returns { available: true } or throws/returns { available: false, error: string }
 */
export async function checkInventoryAvailability(cart: any[]): Promise<{ available: boolean; error?: string }> {
  if (!Array.isArray(cart) || cart.length === 0) {
    return { available: true };
  }

  for (const item of cart) {
    const shapeId = item.shapeId || 'custom';
    const reqQty = Math.max(1, parseInt(item.quantity) || 1);

    const { data: prod, error } = await supabase
      .from('products')
      .select('name, stock')
      .eq('id', shapeId)
      .maybeSingle();

    if (error) {
      console.warn(`checkInventoryAvailability DB check notice for ${shapeId}:`, error.message);
      continue;
    }

    if (prod && typeof prod.stock === 'number' && prod.stock < reqQty) {
      const prodName = prod.name || item.shapeName || shapeId;
      return {
        available: false,
        error: `Insufficient stock for "${prodName}". Requested: ${reqQty}, Available in warehouse: ${prod.stock}`
      };
    }
  }

  return { available: true };
}

/**
 * Loads authoritative prices from the Supabase products catalog
 */
export async function getProductPrices(): Promise<Record<string, number>> {
  const { data, error } = await supabase.from('products').select('id, price');
  if (error || !data) return {};
  const prices: Record<string, number> = {};
  for (const item of data) {
    if (item.id && typeof item.price === 'number') {
      prices[item.id] = item.price;
    }
  }
  return prices;
}

export async function getProductSizePrices(): Promise<Record<string, Record<string, number>>> {
  const { data, error } = await supabase.from('products').select('id, sizes_json');
  if (error || !data) return {};
  const map: Record<string, Record<string, number>> = {};
  for (const item of data) {
    if (item.id && Array.isArray(item.sizes_json)) {
      map[item.id] = {};
      for (const sz of item.sizes_json) {
        if (sz?.size && typeof sz.price === 'number') {
          map[item.id][sz.size] = sz.price;
        }
      }
    }
  }
  return map;
}



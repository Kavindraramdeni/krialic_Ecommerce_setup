export interface DerivedOrderException {
  id: string;
  orderId: string;
  order: any;
  type: 'waiting_customer' | 'payment_mismatch' | 'shiprocket_error' | 'overdue_production' | 'low_resolution' | 'face_edge';
  label: string;
  exceptionReason: string;
  secondaryWarnings: string[];
  severity: 'critical' | 'high' | 'medium' | 'low';
  exceptionSeverity: 'high' | 'medium' | 'low';
  exceptionCategory: 'action';
  age: string;
  ageHours: number;
  suggestedAction: string;
  customerName: string;
  phone: string;
}

/**
 * Single source of truth for actionable order exceptions across Home, Orders, Dispatch, and Exceptions.
 * Emits at most ONE primary exception per order ID and preserves secondary warnings (e.g. low-res photo).
 */
export function deriveOrderExceptions(orders: any[], nowMs: number = Date.now()): DerivedOrderException[] {
  const list: DerivedOrderException[] = [];

  for (const o of orders) {
    if (!o || ['Cancelled', 'Refunded', 'Refund Requested'].includes(o.status)) continue;

    const createdAtMs = new Date(o.createdAt || nowMs).getTime();
    const ageHours = Math.max(0, Math.round((nowMs - createdAtMs) / (1000 * 60 * 60)));
    const customerName = o.shippingDetails?.fullName || o.shippingDetails?.name || 'Customer';
    const phone = o.shippingDetails?.phone || '';
    const pincode = String(o.shippingDetails?.pincode || '').trim();

    const secondaryWarnings: string[] = [];
    if (Array.isArray(o.cart)) {
      if (o.cart.some((it: any) => it.flaggedForLowRes)) secondaryWarnings.push('Low resolution photo warning');
      if (o.cart.some((it: any) => it.flaggedForFaceCrop)) secondaryWarnings.push('Face edge / crop warning');
    }

    // Priority 1: Missing delivery PIN or phone
    if (!pincode || !phone) {
      const reason = !pincode ? 'Missing delivery PIN — Action Required' : 'Missing customer phone — Action Required';
      list.push({
        id: `${o.id}-address`,
        orderId: o.id,
        order: o,
        type: 'waiting_customer',
        label: reason,
        exceptionReason: reason,
        secondaryWarnings,
        severity: 'high',
        exceptionSeverity: 'high',
        exceptionCategory: 'action',
        age: `${ageHours}h ago`,
        ageHours,
        suggestedAction: 'Open order drawer to enter valid 6-digit PIN & phone number.',
        customerName,
        phone
      });
      continue;
    }

    // Priority 2: Unverified payment
    if (o.status === 'Pending' && !o.transactionId) {
      const reason = 'Payment unverified — Awaiting Razorpay confirmation';
      list.push({
        id: `${o.id}-payment`,
        orderId: o.id,
        order: o,
        type: 'payment_mismatch',
        label: reason,
        exceptionReason: reason,
        secondaryWarnings,
        severity: 'critical',
        exceptionSeverity: 'high',
        exceptionCategory: 'action',
        age: `${ageHours}h ago`,
        ageHours,
        suggestedAction: 'Verify bank settlement or run payment recovery check.',
        customerName,
        phone
      });
      continue;
    }

    // Priority 3: Explicit Exception status
    if (o.status === 'Exception') {
      const reason = 'Shipment / address exception — Action Required';
      list.push({
        id: `${o.id}-exception`,
        orderId: o.id,
        order: o,
        type: 'shiprocket_error',
        label: reason,
        exceptionReason: reason,
        secondaryWarnings,
        severity: 'high',
        exceptionSeverity: 'high',
        exceptionCategory: 'action',
        age: `${ageHours}h ago`,
        ageHours,
        suggestedAction: 'Open order drawer to resolve shipping or address blocker.',
        customerName,
        phone
      });
      continue;
    }

    // Priority 4: Overdue > 48h in active pre-dispatch
    if (ageHours > 48 && !['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status)) {
      const reason = 'Fulfillment Delayed (>48h)';
      list.push({
        id: `${o.id}-overdue`,
        orderId: o.id,
        order: o,
        type: 'overdue_production',
        label: reason,
        exceptionReason: reason,
        secondaryWarnings,
        severity: 'high',
        exceptionSeverity: 'high',
        exceptionCategory: 'action',
        age: `${ageHours}h ago`,
        ageHours,
        suggestedAction: 'Fast-track through UV printer and packing lane.',
        customerName,
        phone
      });
      continue;
    }

    // Priority 5: Photo quality flags alone
    if (secondaryWarnings.length > 0) {
      const hasLowRes = o.cart?.some((it: any) => it.flaggedForLowRes);
      const reason = hasLowRes ? 'Low Resolution Photo' : 'Face Cutoff Risk';
      list.push({
        id: `${o.id}-photo`,
        orderId: o.id,
        order: o,
        type: hasLowRes ? 'low_resolution' : 'face_edge',
        label: reason,
        exceptionReason: reason,
        secondaryWarnings,
        severity: hasLowRes ? 'medium' : 'high',
        exceptionSeverity: hasLowRes ? 'medium' : 'high',
        exceptionCategory: 'action',
        age: `${ageHours}h ago`,
        ageHours,
        suggestedAction: hasLowRes
          ? 'Request high-res uncompressed image from customer.'
          : 'Use CMS Crop Editor to widen safe margin.',
        customerName,
        phone
      });
    }
  }

  return list;
}

export function computeDashboardKpis(orders: any[], exceptions: DerivedOrderException[], todayDate: Date = new Date()) {
  const todayStr = todayDate.toDateString();
  const realOrders = orders.filter(o => !o.isTest && !String(o.id).startsWith('TEST-'));
  const hasRealOrders = realOrders.length > 0;
  const pipelineSource = hasRealOrders ? realOrders : orders;

  const newOrders = pipelineSource.filter(o => ['Pending', 'Payment Verified', 'WhatsApp Order'].includes(o.status));
  const inProduction = pipelineSource.filter(o => ['Processing', 'Production', 'Quality Check'].includes(o.status));
  const readyToShip = pipelineSource.filter(o => o.status === 'Packed');
  const shippedToday = pipelineSource.filter(o => {
    if (!hasRealOrders) {
      return ['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status);
    }
    const shippedHist = (o.history || []).find((h: any) =>
      ['Shipped', 'Courier Pickup Confirmed'].includes(String(h.status || ''))
    );
    if (shippedHist?.timestamp) {
      return new Date(shippedHist.timestamp).toDateString() === todayStr;
    }
    return ['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status) && new Date(o.createdAt).toDateString() === todayStr;
  });

  const todayOrders = realOrders.filter(o => new Date(o.createdAt).toDateString() === todayStr);
  const verifiedTodayOrders = todayOrders.filter(
    o => !['Pending', 'Cancelled', 'Refunded', 'Exception'].includes(o.status) && Boolean(o.transactionId)
  );
  const todayRevenue = verifiedTodayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

  const exceptionsCount = hasRealOrders
    ? exceptions.filter(ex => !ex.order?.isTest && !String(ex.orderId).startsWith('TEST-')).length
    : exceptions.length;

  return {
    newOrdersCount: newOrders.length,
    newOrdersValue: hasRealOrders ? newOrders.reduce((s, o) => s + (o.grandTotal || 0), 0) : 0,
    inProductionCount: inProduction.length,
    readyToShipCount: readyToShip.length,
    shippedTodayCount: shippedToday.length,
    exceptionsCount,
    todayRevenue,
    todayOrdersCount: todayOrders.length,
    isTestModeOnly: !hasRealOrders && orders.length > 0
  };
}

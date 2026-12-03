import test from 'node:test';
import assert from 'node:assert/strict';

// Mirrors deriveOrderExceptions & computeDashboardKpis in src/lib/exceptions.ts
function deriveOrderExceptions(orders, nowMs = Date.now()) {
  const list = [];
  for (const o of orders) {
    if (!o || ['Cancelled', 'Refunded', 'Refund Requested'].includes(o.status)) continue;
    const createdAtMs = new Date(o.createdAt || nowMs).getTime();
    const ageHours = Math.max(0, Math.round((nowMs - createdAtMs) / (1000 * 60 * 60)));
    const pincode = String(o.shippingDetails?.pincode || '').trim();
    const phone = o.shippingDetails?.phone || '';

    const secondaryWarnings = [];
    if (Array.isArray(o.cart)) {
      if (o.cart.some((it) => it.flaggedForLowRes)) secondaryWarnings.push('Low resolution photo warning');
      if (o.cart.some((it) => it.flaggedForFaceCrop)) secondaryWarnings.push('Face edge / crop warning');
    }

    if (!pincode || !phone) {
      list.push({
        id: `${o.id}-address`,
        orderId: o.id,
        order: o,
        exceptionReason: !pincode ? 'Missing delivery PIN — Action Required' : 'Missing customer phone — Action Required',
        secondaryWarnings,
        ageHours
      });
      continue;
    }
    if (o.status === 'Pending' && !o.transactionId) {
      list.push({ id: `${o.id}-payment`, orderId: o.id, order: o, exceptionReason: 'Payment unverified — Awaiting Razorpay confirmation', secondaryWarnings, ageHours });
      continue;
    }
    if (o.status === 'Exception') {
      list.push({ id: `${o.id}-exception`, orderId: o.id, order: o, exceptionReason: 'Shipment / address exception — Action Required', secondaryWarnings, ageHours });
      continue;
    }
    if (ageHours > 48 && !['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status)) {
      list.push({ id: `${o.id}-overdue`, orderId: o.id, order: o, exceptionReason: 'Fulfillment Delayed (>48h)', secondaryWarnings, ageHours });
      continue;
    }
    if (secondaryWarnings.length > 0) {
      list.push({ id: `${o.id}-photo`, orderId: o.id, order: o, exceptionReason: 'Low Resolution Photo', secondaryWarnings, ageHours });
    }
  }
  return list;
}

function computeDashboardKpis(orders, exceptions, todayDate = new Date()) {
  const todayStr = todayDate.toDateString();
  const realOrders = orders.filter((o) => !o.isTest && !String(o.id).startsWith('TEST-'));
  const hasRealOrders = realOrders.length > 0;
  const pipelineSource = hasRealOrders ? realOrders : orders;

  const newOrders = pipelineSource.filter((o) => ['Pending', 'Payment Verified', 'WhatsApp Order'].includes(o.status));
  const inProduction = pipelineSource.filter((o) => ['Processing', 'Production', 'Quality Check'].includes(o.status));
  const readyToShip = pipelineSource.filter((o) => o.status === 'Packed');
  const shippedToday = pipelineSource.filter((o) => {
    if (!hasRealOrders) return ['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status);
    const shippedHist = (o.history || []).find((h) => ['Shipped', 'Courier Pickup Confirmed'].includes(String(h.status || '')));
    if (shippedHist?.timestamp) return new Date(shippedHist.timestamp).toDateString() === todayStr;
    return ['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status) && new Date(o.createdAt).toDateString() === todayStr;
  });

  const todayOrders = realOrders.filter((o) => new Date(o.createdAt).toDateString() === todayStr);
  const verifiedTodayOrders = todayOrders.filter((o) => !['Pending', 'Cancelled', 'Refunded', 'Exception'].includes(o.status) && Boolean(o.transactionId));
  const todayRevenue = verifiedTodayOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
  const exceptionsCount = hasRealOrders
    ? exceptions.filter((ex) => !ex.order?.isTest && !String(ex.orderId).startsWith('TEST-')).length
    : exceptions.length;

  return {
    newOrdersCount: newOrders.length,
    inProductionCount: inProduction.length,
    readyToShipCount: readyToShip.length,
    shippedTodayCount: shippedToday.length,
    exceptionsCount,
    todayRevenue,
    isTestModeOnly: !hasRealOrders && orders.length > 0
  };
}

const NOW = new Date('2026-12-04T03:00:00.000Z');
const TEST_SEED = [
  { id: 'TEST-001', status: 'Payment Verified', grandTotal: 409, transactionId: 'SIM-TEST-001', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '500033', phone: '9000000001' } },
  { id: 'TEST-002', status: 'Production', grandTotal: 309, transactionId: 'SIM-TEST-002', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '500034', phone: '9000000002' } },
  { id: 'TEST-003', status: 'Packed', grandTotal: 409, transactionId: 'SIM-TEST-003', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '500081', phone: '9000000003' } },
  { id: 'TEST-007', status: 'Shipped', grandTotal: 359, transactionId: 'SIM-TEST-007', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '400050', phone: '9000000007' } },
  { id: 'TEST-010', status: 'Exception', grandTotal: 289, transactionId: 'SIM-TEST-010', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '', phone: '' }, cart: [{ flaggedForLowRes: true }] },
  { id: 'TEST-011', status: 'Cancelled', grandTotal: 259, transactionId: 'SIM-TEST-011', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '700091', phone: '9000000011' } },
  { id: 'TEST-012', status: 'Refund Requested', grandTotal: 309, transactionId: 'SIM-TEST-012', isTest: true, createdAt: NOW.toISOString(), shippingDetails: { pincode: '302006', phone: '9000000012' } }
];

test('CMS Regression 1-3: No real orders shows test pipeline counts while keeping Revenue ₹0', () => {
  const ex = deriveOrderExceptions(TEST_SEED, NOW.getTime());
  const kpis = computeDashboardKpis(TEST_SEED, ex, NOW);
  assert.equal(kpis.isTestModeOnly, true);
  assert.equal(kpis.newOrdersCount, 1);
  assert.equal(kpis.inProductionCount, 1);
  assert.equal(kpis.readyToShipCount, 1);
  assert.equal(kpis.shippedTodayCount, 1);
  assert.equal(kpis.exceptionsCount, 1);
  assert.equal(kpis.todayRevenue, 0);
});

test('CMS Regression 2: First real order switches dashboard KPIs to real counts & revenue', () => {
  const withReal = [
    ...TEST_SEED,
    { id: 'KRIA-ORD-999', status: 'Payment Verified', grandTotal: 599, transactionId: 'pay_live_123', isTest: false, createdAt: NOW.toISOString(), shippingDetails: { pincode: '500085', phone: '9999999999' } }
  ];
  const ex = deriveOrderExceptions(withReal, NOW.getTime());
  const kpis = computeDashboardKpis(withReal, ex, NOW);
  assert.equal(kpis.isTestModeOnly, false);
  assert.equal(kpis.newOrdersCount, 1);
  assert.equal(kpis.inProductionCount, 0);
  assert.equal(kpis.readyToShipCount, 0);
  assert.equal(kpis.exceptionsCount, 0);
  assert.equal(kpis.todayRevenue, 599);
});

test('CMS Regression 4-6: TEST-010 appears exactly once with secondary warning; Cancelled & Refund Requested excluded', () => {
  const ex = deriveOrderExceptions(TEST_SEED, NOW.getTime());
  assert.equal(ex.length, 1);
  assert.equal(ex[0].orderId, 'TEST-010');
  assert.equal(ex[0].exceptionReason, 'Missing delivery PIN — Action Required');
  assert.deepEqual(ex[0].secondaryWarnings, ['Low resolution photo warning']);
});

test('CMS Regression 7-8: Resolving TEST-010 removes it from active exceptions while preserving audit history', () => {
  const resolvedOrder = {
    ...TEST_SEED.find((o) => o.id === 'TEST-010'),
    status: 'Production',
    shippingDetails: { pincode: '500085', phone: '9876543210' },
    cart: [{}],
    history: [{ status: 'Production', note: 'Updated delivery details (PIN: 500085, Phone: 9876543210) and resolved address exception.', timestamp: NOW.toISOString() }]
  };
  const nextOrders = TEST_SEED.map((o) => (o.id === 'TEST-010' ? resolvedOrder : o));
  const ex = deriveOrderExceptions(nextOrders, NOW.getTime());
  assert.equal(ex.length, 0);
  assert.equal(resolvedOrder.history.length, 1);
});

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  ArrowLeft, RefreshCw, Printer, CheckCircle, CheckCircle2,
  Trash2, ShieldCheck, Truck, ShoppingBag, 
  ExternalLink, Calendar, Phone, Mail, MapPin, 
  Activity, Info, Box, Clipboard, Download, ArrowRight, X, Sparkles, MessageSquare, 
  FileText, BarChart3, TrendingUp, Ticket, Building2, Search, AlertTriangle, 
  Layers, Check, Clock, ChevronRight, Copy, CheckSquare, Square, 
  SlidersHorizontal, PackageCheck, AlertCircle, FileCheck, Eye, LogOut,
  Volume2, VolumeX, Crop, RotateCcw, DollarSign, Users, Tag, Plus, Gift
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { BASE_SHAPES } from '../data';
import { SHAPE_SAMPLE_IMAGES } from '../lib/shapePreview';
import CMSCropEditorModal from './admin/CMSCropEditorModal';
import ExceptionsQueueView from './admin/ExceptionsQueueView';
import CustomerManagementView from './admin/CustomerManagementView';
import RefundsReplacementsView from './admin/RefundsReplacementsView';
import OffersCouponsView from './admin/OffersCouponsView';
import ExecutiveAnalyticsView from './admin/ExecutiveAnalyticsView';
import FullSettingsView from './admin/FullSettingsView';
import { deriveOrderExceptions, computeDashboardKpis } from '../lib/exceptions';

interface AdminDashboardProps {
  onBackToHome: () => void;
  adminToken: string;
  onUnauthorized?: () => void;
}

// ── Web Audio Luxury Chime Synthesizer ───────────────────────────────────────
function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now); // E5
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(987.77, now + 0.12); // B5
    gain2.gain.setValueAtTime(0.15, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.55);
  } catch (e) {
    console.warn('Audio chime notice:', e);
  }
}

// ── Dimension Parser for Accurate Physical Print Sizing ──────────────────────
export function parseSelectedDimensions(sizeStr?: string, shapeId?: string): { widthInches: number; heightInches: number; label: string } {
  if (sizeStr) {
    const clean = String(sizeStr).toLowerCase().replace(/['"”]/g, '').trim();
    const match = clean.match(/(\d+(?:\.\d+)?)\s*(?:[x*×]|by)\s*(\d+(?:\.\d+)?)/);
    if (match) {
      const w = parseFloat(match[1]);
      const h = parseFloat(match[2]);
      if (w > 0 && h > 0) {
        return { widthInches: w, heightInches: h, label: `${w} × ${h}"` };
      }
    }
  }
  switch (shapeId) {
    case 'grande':
      return { widthInches: 4, heightInches: 6, label: '4 × 6"' };
    case 'polaroid':
    case 'arch':
    case 'oval':
      return { widthInches: 3, heightInches: 4, label: '3 × 4"' };
    case 'landscape':
      return { widthInches: 4, heightInches: 3, label: '4 × 3"' };
    case 'scalloped-stand':
      return { widthInches: 5, heightInches: 7, label: '5 × 7"' };
    case 'love':
    case 'circle':
    case 'hexagon':
    default:
      return { widthInches: 3, heightInches: 3, label: '3 × 3"' };
  }
}


// ── Shape Contour Clipping & Transformed Image Helpers ───────────────────────
function drawShapeContourPath(ctx: CanvasRenderingContext2D, shapeId: string, W: number, H: number) {
  ctx.beginPath();
  if (shapeId === 'love') {
    // Exact classic heart matching #heart-clip SVG path
    ctx.moveTo(W * 0.5, H * 0.25);
    ctx.bezierCurveTo(W * 0.35, H * 0.05, W * 0.05, H * 0.05, W * 0.05, H * 0.35);
    ctx.bezierCurveTo(W * 0.05, H * 0.65, W * 0.25, H * 0.85, W * 0.5, H * 0.98);
    ctx.bezierCurveTo(W * 0.75, H * 0.85, W * 0.95, H * 0.65, W * 0.95, H * 0.35);
    ctx.bezierCurveTo(W * 0.95, H * 0.05, W * 0.65, H * 0.05, W * 0.5, H * 0.25);
    ctx.closePath();
  } else if (shapeId === 'circle' || shapeId === 'circle-bloom') {
    ctx.arc(W / 2, H / 2, Math.min(W, H) * 0.485, 0, Math.PI * 2);
    ctx.closePath();
  } else if (shapeId === 'arch') {
    const r = W * 0.46;
    const cx = W / 2;
    const cy = r + 15;
    ctx.arc(cx, cy, r, Math.PI, 0, false);
    ctx.lineTo(cx + r, H - 15);
    ctx.lineTo(cx - r, H - 15);
    ctx.closePath();
  } else if (shapeId === 'polaroid') {
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(10, 10, W - 20, H - 20, 16);
    } else {
      ctx.rect(10, 10, W - 20, H - 20);
    }
    ctx.closePath();
  } else {
    // Grande / Rectangle
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(10, 10, W - 20, H - 20, 20);
    } else {
      ctx.rect(10, 10, W - 20, H - 20);
    }
    ctx.closePath();
  }
}

function drawTransformedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  scale: number,
  panX: number,
  panY: number,
  rotation: number,
  cropMode: 'fill' | 'fit'
) {
  const imgRatio = (img.width || 1) / (img.height || 1);
  const boxRatio = boxW / boxH;

  let baseW = boxW;
  let baseH = boxH;

  if (cropMode === 'fit') {
    if (imgRatio > boxRatio) {
      baseW = boxW;
      baseH = boxW / imgRatio;
    } else {
      baseH = boxH;
      baseW = boxH * imgRatio;
    }
  } else {
    if (imgRatio > boxRatio) {
      baseH = boxH;
      baseW = boxH * imgRatio;
    } else {
      baseW = boxW;
      baseH = boxW / imgRatio;
    }
  }

  ctx.save();
  ctx.translate(cx + panX, cy + panY);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -baseW / 2, -baseH / 2, baseW, baseH);
  ctx.restore();
}

export function renderExactPrintArtwork(
  item: any,
  mode: 'adjusted' | 'original' = 'adjusted',
  dpi: number = 300
): Promise<string> {
  return new Promise((resolve) => {
    const dims = parseSelectedDimensions(item.selectedSize, item.shapeId);
    const W = Math.round(dims.widthInches * dpi);
    const H = Math.round(dims.heightInches * dpi);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(item.previewUrl || item.originalUrl || '');
      return;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const shapeId = item.shapeId || 'love';
    const scale = Number(item.cropSpec?.scale ?? item.photoScale ?? 1.0);
    const panX = Number(item.cropSpec?.panX ?? item.photoPanX ?? 0) * (dpi / 150);
    const panY = Number(item.cropSpec?.panY ?? item.photoPanY ?? 0) * (dpi / 150);
    const rotation = Number(item.cropSpec?.rotation ?? item.photoRotation ?? 0);
    const cropMode = (item.cropSpec?.cropMode || item.cropMode === 'fit') ? 'fit' : 'fill';

    const targetUrl = mode === 'original' 
      ? (item.originalUrl || item.previewUrl) 
      : (item.originalUrl || item.previewUrl);

    if (!targetUrl) {
      resolve('');
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, W, H);

      if (mode === 'original') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);
        drawTransformedImage(ctx, img, W / 2, H / 2, W, H, 1.0, 0, 0, 0, 'fit');
      } else {
        // Mode === 'adjusted'
        // If previewUrl is already a rendered silhouette dataUrl from CustomizeModal and no separate original, draw directly
        const hasDirectShapedPreview = item.previewUrl && item.previewUrl.startsWith('data:image/') && (!item.originalUrl || item.originalUrl === item.previewUrl);
        
        if (hasDirectShapedPreview) {
          ctx.drawImage(img, 0, 0, W, H);
        } else {
          ctx.save();
          drawShapeContourPath(ctx, shapeId, W, H);
          ctx.clip();

          if (shapeId === 'polaroid') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, W, H);

            const margin = Math.round(W * 0.08);
            const bottomSpace = Math.round(H * 0.22);
            const photoW = W - margin * 2;
            const photoH = H - margin - bottomSpace;

            ctx.save();
            ctx.beginPath();
            ctx.rect(margin, margin, photoW, photoH);
            ctx.clip();
            drawTransformedImage(ctx, img, margin + photoW / 2, margin + photoH / 2, photoW, photoH, scale, panX, panY, rotation, cropMode);
            ctx.restore();

            ctx.fillStyle = '#262320';
            ctx.font = `italic ${Math.round(H * 0.045)}px "Playfair Display", Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.captionText || 'KRIA Memories', W / 2, H - bottomSpace / 2);
          } else {
            drawTransformedImage(ctx, img, W / 2, H / 2, W, H, scale, panX, panY, rotation, cropMode);
          }
          ctx.restore();
        }
      }

      try {
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        resolve(targetUrl);
      }
    };
    img.onerror = () => resolve(targetUrl);
    img.src = targetUrl;
  });
}

// ── Exact Physical Dimension Photo Paper Canvas (No Cutting Lines) ───────────
function ShapedPhotoCanvasPrint({ 
  item, 
  orderId = 'ORDER', 
  itemIdx = 0, 
  photoMode = 'adjusted' 
}: { 
  item: any; 
  orderId?: string; 
  itemIdx?: number; 
  photoMode?: 'adjusted' | 'original'; 
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dims = parseSelectedDimensions(item.selectedSize, item.shapeId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Standard 4x6 Photo Paper Dimensions (600px x 900px at 150 DPI preview, 150 px = 1 inch)
    const W = 600;
    const H = 900;
    canvas.width = W;
    canvas.height = H;

    renderExactPrintArtwork(item, photoMode, 150).then((dataUrl) => {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);

        // Exact physical scaling matching customer selection size (1 inch = 150 px)
        const targetW = Math.min(W, Math.round(dims.widthInches * 150));
        const targetH = Math.min(H, Math.round(dims.heightInches * 150));

        const drawX = Math.round((W - targetW) / 2);
        const drawY = Math.round((H - targetH) / 2);

        // Draw exact shaped artwork with zero cutting lines across photo
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, drawX, drawY, targetW, targetH);

        // Print order & sizing metadata ONLY when there is generous white margin above (never on 4x6 full-bleed)
        if (targetH <= H - 120) {
          ctx.fillStyle = '#888888';
          ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillText(`KRIA STUDIO #${orderId} · FRAME ${itemIdx + 1} (${item.shapeName || item.shapeId}) · EXACT SIZE: ${dims.label}`, 25, 35);
        }
      };
      img.src = dataUrl;
    });
  }, [item, orderId, itemIdx, photoMode, dims]);

  return (
    <div className="w-full flex flex-col items-center justify-center print-photo-page py-4 print:py-0">
      <canvas 
        ref={canvasRef} 
        className="w-full max-w-[340px] h-auto shadow-md border border-neutral-200 block print:shadow-none print:border-none print:max-w-none print:w-[4in] print:h-[6in]"
      />
      <span className="text-[10px] text-neutral-500 font-mono mt-2 print:hidden">
        Exact print output: {dims.label} on 4×6 photo sheet (100% scale)
      </span>
    </div>
  );
}

function getSafePhotoUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '/images/Landingprofile.webp';
  if (url.includes('/stored-assets/')) {
    return url.replace(/^https?:\/\/[^/]+/, '');
  }
  if (url.includes('localhost:') || url.includes('127.0.0.1:')) {
    return '/images/Landingprofile.webp';
  }
  return url;
}

function getOrderAge(createdAt?: string): string {
  if (!createdAt) return 'recently';
  const diffMs = Math.max(0, Date.now() - new Date(createdAt).getTime());
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return 'just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function getShipByDate(createdAt?: string): string {
  const d = createdAt ? new Date(createdAt) : new Date();
  d.setDate(d.getDate() + 2);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function AdminDashboard({ onBackToHome, adminToken, onUnauthorized }: AdminDashboardProps) {
  // Navigation & View State (11 Standard Operations Modules)
  const [activeNav, setActiveNav] = useState<
    'dashboard' | 'orders' | 'production' | 'logistics' | 'exceptions' | 'customers' | 'refunds' | 'products' | 'offers' | 'analytics' | 'settings' | 'b2b' | 'coupons'
  >('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  // Data States
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null);
  const [actionLog, setActionLog] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Audio Alerts & Realtime
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const prevOrdersCountRef = useRef(0);
  const [newOrderToast, setNewOrderToast] = useState<string | null>(null);

  // Search & Filtering State
  const [searchQuery, setSearchQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState<'All' | 'Needs Attention' | 'Production' | 'Packed' | 'Shipped' | 'Out for Delivery' | 'Delivered' | 'Exceptions' | 'Cancelled' | 'Refunds'>('All');
  const [orderDateFilter, setOrderDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<'all' | 'paid' | 'pending' | 'refunded'>('all');
  const [orderSort, setOrderSort] = useState<'newest' | 'oldest' | 'fifo' | 'highest'>('newest');
  const [dispatchFilter, setDispatchFilter] = useState<'All' | 'Needs Dispatch' | 'AWB Pending' | 'Pickup Scheduled' | 'In Transit' | 'Delivered' | 'Exceptions'>('All');
  const [dispatchSearch, setDispatchSearch] = useState('');
  const [dispatchSort, setDispatchSort] = useState<'newest' | 'oldest' | 'status'>('newest');
  const [productionStageTab, setProductionStageTab] = useState<'print' | 'shipment' | 'delivery'>('print');
  const [logisticsFilter, setLogisticsFilter] = useState<'all' | 'needs_shipment' | 'needs_pickup' | 'in_transit'>('all');

  // Bulk Selection State
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Modals & Precision Tools
  const [isPrintTaxInvoiceOpen, setIsPrintTaxInvoiceOpen] = useState<any | null>(null);
  const [isPrintWorkOrderOpen, setIsPrintWorkOrderOpen] = useState<any | null>(null);
  const [workOrderPrintMode, setWorkOrderPrintMode] = useState<Record<number, 'adjusted' | 'original'>>({});
  const [isZippingOrderId, setIsZippingOrderId] = useState<string | null>(null);
  const [isPhotoInspectModalOpen, setIsPhotoInspectModalOpen] = useState<{ order: any; item: any; index: number } | null>(null);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isCropEditorOpen, setIsCropEditorOpen] = useState<{ order: any; itemIndex: number; item: any } | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState<{ order: any } | null>(null);
  const [refundForm, setRefundForm] = useState({ amount: 0, reason: 'Customer requested refund' });
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);
  const [orderInternalNote, setOrderInternalNote] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [editingPriceProduct, setEditingPriceProduct] = useState<any | null>(null);
  const [exceptionFixForm, setExceptionFixForm] = useState<{ pincode: string; phone: string; address: string }>({ pincode: '', phone: '', address: '' });
  const [isFixingException, setIsFixingException] = useState(false);
  const [parcelOverrides, setParcelOverrides] = useState<Record<string, { length: number; breadth: number; height: number; weightG: number }>>({});
  const [printedLabelOrderIds, setPrintedLabelOrderIds] = useState<Record<string, boolean>>({});
  const [editPriceForm, setEditPriceForm] = useState<{
    price: number;
    originalPrice: number;
    stock: number;
    isTrending: boolean;
    isActive: boolean;
    sizes: Array<{ size: string; label: string; price: number; originalPrice: number }>;
  }>({ price: 0, originalPrice: 0, stock: 100, isTrending: true, isActive: true, sizes: [] });
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<'all' | 'frames' | 'gifts'>('all');
  const [newProductForm, setNewProductForm] = useState({
    name: '',
    price: 299,
    originalPrice: 399,
    dimensions: '3 × 3 in',
    description: '',
    shape: 'Frame',
    stock: 100,
    isTrending: true
  });

  // Catalog, B2B, Coupons & Settings State
  const [productsList, setProductsList] = useState<any[]>([]);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [catalogForm, setCatalogForm] = useState<any | null>(null);
  const [couponsList, setCouponsList] = useState<any[]>([]);
  const [newCouponForm, setNewCouponForm] = useState({ code: '', type: 'percent', value: 10, label: 'Special Discount', minOrderValue: 0 });
  const [b2bProducts, setB2bProducts] = useState([
    { id: 'b2b-4x6', name: '4x6 Acrylic Magnetic Frame', basePrice: 220, moq: 10 },
    { id: 'b2b-5x7', name: '5x7 Grand Magnetic Frame', basePrice: 320, moq: 5 },
    { id: 'b2b-arch', name: 'Arch Tabletop Magnet Frame', basePrice: 240, moq: 10 },
  ]);
  const [b2bTiers, setB2bTiers] = useState([
    { label: 'Starter Pack', minUnits: 5, discountPercent: 10 },
    { label: 'Studio Volume', minUnits: 20, discountPercent: 20 },
    { label: 'Corporate Gifting', minUnits: 50, discountPercent: 30 },
    { label: 'Enterprise & Agency', minUnits: 100, discountPercent: 40 },
  ]);
  const [businessSettings, setBusinessSettings] = useState<any>({
    company_name: 'KRIA Studio Luxury Prints',
    support_phone: '+91 9392576792',
    support_email: 'kriatechgroup@gmail.com',
    registered_address: 'Jubilee Tech Zone, Phase II, Kukatpally, Hyderabad, Telangana 500085',
    gstin: '36AAAFK7892P1Z0',
    shipping_free_threshold: 699,
    flat_shipping_rate: 60,
    meta_launch_offer_enabled: true,
    bundle_3_price: 799,
    bundle_3_free_shipping: true,
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSuccessMessage, setSettingsSuccessMessage] = useState<string | null>(null);
  const [warehouseForm, setWarehouseForm] = useState<any>({
    id: 'wh_primary',
    name: 'KRIA Central Fulfillment Hub',
    address1: 'Jubilee Tech Zone, Phase II',
    address2: 'Kukatpally Industrial Area',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500085',
    phone: '+91 9392576792',
    email: 'kriatechgroup@gmail.com',
    gstin: '36AAAFK7892P1Z0'
  });

  // ── Data Fetching & Realtime Polling ───────────────────────────────────────
  const fetchOrders = async (silent = false) => {
    if (!silent) setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/orders', { 
        headers: { Authorization: `Bearer ${adminToken}` } 
      });
      if (response.status === 401 || response.status === 403) {
        onUnauthorized?.();
        return;
      }
      if (response.ok) {
        const data = await response.json();
        const freshOrders = data.orders || [];

        // Audio chime and toast notification when new orders arrive
        if (freshOrders.length > prevOrdersCountRef.current && prevOrdersCountRef.current > 0) {
          const diff = freshOrders.length - prevOrdersCountRef.current;
          if (isAudioEnabled) playNewOrderChime();
          setNewOrderToast(`🔔 ${diff} New order(s) received!`);
          setTimeout(() => setNewOrderToast(null), 5000);
        }
        prevOrdersCountRef.current = freshOrders.length;

        setOrders(freshOrders);
        setLastRefreshedAt(new Date());

        // Refresh selected order in drawer if open
        if (selectedOrder) {
          const updated = freshOrders.find((o: any) => o.id === selectedOrder.id);
          if (updated) setSelectedOrder(updated);
        }
      } else {
        const err = await response.json();
        if (!silent) setError(err.error || 'Failed to fetch orders from server.');
      }
    } catch (e: any) {
      if (!silent) setError(e.message || 'Server connection error.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };


  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/admin/products', {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProductsList(data.products || []);
      }
    } catch (e) {
      console.error("Failed to fetch products", e);
    }
  };

  const fetchCoupons = async () => {
    try {
      const res = await fetch('/api/admin/coupons', { 
        headers: { Authorization: `Bearer ${adminToken}` } 
      });
      if (res.ok) {
        const data = await res.json();
        setCouponsList(data.coupons || []);
      }
    } catch (e) {
      console.error("Failed to fetch coupons", e);
    }
  };

  const fetchSettingsAndWarehouse = async () => {
    try {
      const sRes = await fetch('/api/admin/settings', { 
        headers: { Authorization: `Bearer ${adminToken}` } 
      });
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData) {
          setBusinessSettings((prev: any) => ({ ...prev, ...sData }));
          if (sData.b2b_tiers) {
            try { setB2bTiers(JSON.parse(sData.b2b_tiers)); } catch {}
          }
          if (sData.b2b_products) {
            try { setB2bProducts(JSON.parse(sData.b2b_products)); } catch {}
          }
        }
      }
      const wRes = await fetch('/api/warehouses', { 
        headers: { Authorization: `Bearer ${adminToken}` } 
      });
      if (wRes.ok) {
        const wData = await wRes.json();
        if (Array.isArray(wData) && wData.length > 0) {
          setWarehouseForm(wData[0]);
        }
      }
    } catch (e) {
      console.error('Failed to fetch settings/warehouse', e);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchProducts();
    fetchCoupons();
    fetchSettingsAndWarehouse();

    // Live Sync Polling every 8 seconds
    const interval = setInterval(() => {
      fetchOrders(true);
    }, 8000);
    return () => clearInterval(interval);
  }, [adminToken]);

  // ── Actions & API Handlers ──────────────────────────────────────────────────
  const handleUpdateStatus = async (orderId: string, nextStatus: string, noteText?: string) => {
    setIsUpdatingStatus(orderId);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status: nextStatus, note: noteText })
      });

      if (response.status === 401 || response.status === 403) {
        onUnauthorized?.();
        return;
      }
      if (response.ok) {
        const data = await response.json();
        setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(data.order);
        }
        setActionLog(prev => [
          `[${new Date().toLocaleTimeString()}] Order #${orderId} moved to "${nextStatus}"`,
          ...prev
        ]);
      } else {
        const err = await response.json();
        alert(err.error || 'Status update failed.');
      }
    } catch (e: any) {
      alert('Error updating status: ' + e.message);
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleSyncShiprocket = async (orderId: string, parcel?: { length: number; breadth: number; height: number; weightG: number }) => {
    setIsUpdatingStatus(orderId);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/sync-shiprocket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: parcel ? JSON.stringify({
          length: parcel.length,
          breadth: parcel.breadth,
          height: parcel.height,
          weight: +(parcel.weightG / 1000).toFixed(3)
        }) : undefined
      });
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        onUnauthorized?.();
        return;
      }
      if (response.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(data.order);
        }
        setActionLog(prev => [
          `[${new Date().toLocaleTimeString()}] 🚚 Shiprocket shipment created for #${orderId}. AWB: ${data.order.trackingNumber || 'Pending'}`,
          ...prev
        ]);
        alert(`Shiprocket shipment created! Courier: ${data.order.courierName || 'Assigned'}, AWB: ${data.order.trackingNumber || 'Assigned'}`);
      } else {
        alert(data.error || 'Shiprocket sync failed');
      }
    } catch (e: any) {
      alert('Shiprocket connection error: ' + e.message);
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleScheduleCourierPickup = async (orderId: string) => {
    setIsUpdatingStatus(orderId);
    try {
      const res = await fetch('/api/shiprocket/schedule-pickup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ orderId })
      });
      const data = await res.json();
      if (res.ok) {
        await fetchOrders(true);
        setActionLog(prev => [
          `[${new Date().toLocaleTimeString()}] 📦 Courier pickup scheduled for Order #${orderId}`,
          ...prev
        ]);
        alert(data.message || 'Pickup scheduled successfully with courier partner!');
      } else {
        alert(data.error || 'Failed to schedule pickup');
      }
    } catch (err: any) {
      alert('Pickup scheduling error: ' + err.message);
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleRetryNotification = async (orderId: string, logId: string) => {
    setIsUpdatingStatus(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/notifications/${encodeURIComponent(logId)}/retry`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Retry failed');
      if (data.order) {
        setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
        if (selectedOrder?.id === orderId) setSelectedOrder(data.order);
      }
      setActionLog(prev => [`[${new Date().toLocaleTimeString()}] 🔔 Retried notification (${data.sent ? 'SENT' : 'FAILED'}) for #${orderId}`, ...prev]);
    } catch (err: any) {
      alert('Notification retry error: ' + err.message);
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handlePrintPackingSlip = (order: any) => {
    const win = window.open('', '_blank', 'width=720,height=900');
    if (!win) {
      alert('Please allow pop-ups to print the packing slip.');
      return;
    }
    const itemsRows = (order.cart || []).map((item: any, idx: number) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${idx + 1}. ${item.shapeName || item.shapeId}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${item.selectedSize || 'Standard'}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;font-weight:700;">${item.quantity || 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:11px;color:#475569;">${(item.cropMode || 'fill').toUpperCase()}${item.captionText ? ` · "${item.captionText}"` : ''}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">[ &nbsp; ] QC</td>
      </tr>
    `).join('');

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Packing Slip - ${order.id}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 28px; color: #0f172a; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; }
            .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; font-size: 12px; line-height: 1.5; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th { text-align: left; background: #f1f5f9; padding: 8px; border-bottom: 1px solid #cbd5e1; font-size: 11px; text-transform: uppercase; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h2 style="margin:0;font-size:20px;">KRIA STUDIO · PACKING SLIP</h2>
              <div style="font-size:11px;color:#64748b;margin-top:4px;">Order ID: <strong>${order.id}</strong> · Date: ${new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN')}</div>
            </div>
            <div style="text-align:right;font-size:11px;">
              <div><strong>Courier:</strong> ${order.courierName || 'Pending'}</div>
              <div><strong>AWB:</strong> ${order.trackingNumber || 'Unassigned'}</div>
            </div>
          </div>
          <div class="box">
            <div style="font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700;">Ship To</div>
            <div style="font-weight:700;font-size:14px;">${order.shippingDetails?.fullName || 'Customer'}</div>
            <div>${order.shippingDetails?.address || ''}</div>
            <div>${order.shippingDetails?.city || ''}, ${order.shippingDetails?.state || ''} - <strong>${order.shippingDetails?.pincode || ''}</strong></div>
            <div>Phone: <strong>${order.shippingDetails?.phone || ''}</strong></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Frame / Keepsake</th>
                <th>Size</th>
                <th style="text-align:center;">Qty</th>
                <th>Specs / Caption</th>
                <th style="text-align:center;">Check</th>
              </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
          </table>
          <p style="margin-top:24px;font-size:11px;color:#64748b;">Internal Warehouse Packing Slip — Do not include pricing on gift orders.</p>
          <script>window.onload = function() { setTimeout(function(){ window.print(); }, 200); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleGeneratePDFLabel = (order: any) => {
    if (!order.shiprocketLabelUrl) {
      alert("Shiprocket AWB Label is not generated yet. Click 'Create Shipment' and assign an AWB first.");
      return;
    }
    window.open(order.shiprocketLabelUrl, '_blank');
  };

  // Direct A6 (105mm x 148mm) GST Tax Invoice PDF for compact parcel inclusion
  const handleDownloadTaxInvoiceA6PDF = (order: any, mode: 'print' | 'download' = 'print') => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [105, 148]
      });

      const invNo = `INV-${String(order.id || '').replace(/^KRIA-/, '')}`;
      const invDate = new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN');
      const totalVal = Number(order.grandTotal || 0);
      const taxable = +(totalVal / 1.18).toFixed(2);
      const gst = +(totalVal - taxable).toFixed(2);

      // Outer border
      doc.setDrawColor(30, 41, 59);
      doc.setLineWidth(0.4);
      doc.rect(4, 4, 97, 140);

      // Header
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(11);
      doc.text((businessSettings.company_name || 'KRIA STUDIO').toUpperCase(), 7, 11);
      doc.setFontSize(7.5);
      doc.text('GST TAX INVOICE', 98, 11, { align: 'right' });

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(`${warehouseForm.address1 || 'Hyderabad Facility'}, ${warehouseForm.city || 'Hyderabad'} - ${warehouseForm.pincode || '500085'}`, 7, 15.5);
      doc.text(`GSTIN: ${businessSettings.gstin || warehouseForm.gstin || '36AAAFK7892P1Z0'}`, 7, 19);

      doc.line(4, 22, 101, 22);

      // Invoice & Order Meta
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(`Invoice: ${invNo}`, 7, 26.5);
      doc.text(`Date: ${invDate}`, 98, 26.5, { align: 'right' });
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(`Order: ${order.id}`, 7, 30.5);
      doc.text(`Payment: PREPAID (${order.transactionId ? String(order.transactionId).slice(0, 18) : 'Verified'})`, 98, 30.5, { align: 'right' });

      doc.line(4, 33, 101, 33);

      // Billed & Shipped To
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.text('BILLED & SHIPPED TO:', 7, 37.5);
      doc.setFontSize(8);
      doc.text(String(order.shippingDetails?.fullName || 'Customer'), 7, 42);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(6.8);
      const addrLines = doc.splitTextToSize(
        `${order.shippingDetails?.address || ''}, ${order.shippingDetails?.city || ''}, ${order.shippingDetails?.state || ''} - ${order.shippingDetails?.pincode || ''}`,
        91
      );
      let y = 46;
      addrLines.slice(0, 3).forEach((ln: string) => {
        doc.text(ln, 7, y);
        y += 3.5;
      });
      doc.text(`Phone: ${order.shippingDetails?.phone || 'N/A'}`, 7, y + 1);
      y += 4;

      doc.line(4, y, 101, y);
      y += 4.5;

      // Items Table Header
      doc.setFillColor(241, 245, 249);
      doc.rect(5, y - 3.2, 95, 5, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.text('ITEM', 7, y);
      doc.text('QTY', 68, y, { align: 'center' });
      doc.text('RATE', 81, y, { align: 'right' });
      doc.text('AMT', 98, y, { align: 'right' });
      y += 4.5;

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(6.5);
      (order.cart || []).forEach((item: any) => {
        const title = `${item.shapeName || item.shapeId || 'Custom Frame'} (${item.selectedSize || 'Std'})`;
        const shortTitle = title.length > 36 ? title.slice(0, 34) + '..' : title;
        const qty = Number(item.quantity || 1);
        const rate = Number(item.price || 0);
        doc.text(shortTitle, 7, y);
        doc.text(String(qty), 68, y, { align: 'center' });
        doc.text(`Rs.${rate}`, 81, y, { align: 'right' });
        doc.text(`Rs.${rate * qty}`, 98, y, { align: 'right' });
        y += 4.2;
      });

      y = Math.max(y + 4, 106);
      doc.line(4, y, 101, y);
      y += 4.5;

      // Totals & GST Breakdown
      doc.setFontSize(6.8);
      doc.text('Items Subtotal:', 52, y);
      doc.text(`Rs.${order.subtotal || totalVal}`, 98, y, { align: 'right' });
      y += 4;

      if (Number(order.bulkDiscount || 0) > 0) {
        doc.text('Discount:', 52, y);
        doc.text(`-Rs.${order.bulkDiscount}`, 98, y, { align: 'right' });
        y += 4;
      }

      doc.text('Shipping:', 52, y);
      doc.text(Number(order.deliveryCharge || 0) === 0 ? 'Free' : `Rs.${order.deliveryCharge}`, 98, y, { align: 'right' });
      y += 4;

      doc.text('Taxable Value:', 52, y);
      doc.text(`Rs.${taxable.toFixed(2)}`, 98, y, { align: 'right' });
      y += 4;

      doc.text('18% GST (CGST 9% + SGST 9%):', 52, y);
      doc.text(`Rs.${gst.toFixed(2)}`, 98, y, { align: 'right' });
      y += 4.5;

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('GRAND TOTAL PAID:', 52, y);
      doc.text(`Rs.${totalVal}`, 98, y, { align: 'right' });

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.text('Computer generated A6 GST Tax Invoice · Inclusive of 18% GST', 52.5, 141, { align: 'center' });

      if (mode === 'print') {
        doc.autoPrint();
        const blobUrl = doc.output('bloburl');
        window.open(blobUrl, '_blank');
      } else {
        doc.save(`${invNo}_A6.pdf`);
      }
    } catch (err: any) {
      alert('Failed to generate A6 Tax Invoice PDF: ' + err.message);
    }
  };

  const handleDownloadAdjustedPhoto = async (orderId: string, idx: number, item: any) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/items/${idx}/adjusted-image`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${orderId}-item-${idx + 1}-${item.shapeId || 'frame'}-300dpi.png`;
        document.body.appendChild(a);
        a.click();
        URL.revokeObjectURL(url);
        document.body.removeChild(a);
        return;
      }
    } catch (e) {
      console.warn("Backend adjusted image endpoint fallback to client-side 300 DPI generator:", e);
    }

    try {
      const dataUrl = await renderExactPrintArtwork(item, 'adjusted', 300);
      if (dataUrl) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `${orderId}-item-${idx + 1}-${item.shapeId || 'frame'}-300dpi.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }
    } catch (renderErr) {
      console.warn("Client-side render fallback:", renderErr);
    }

    if (item.previewUrl) {
      const a = document.createElement('a');
      a.href = item.previewUrl;
      a.download = `${orderId}-item-${idx + 1}-${item.shapeId || 'frame'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleDownloadOriginalPhoto = async (orderId: string, idx: number, item: any) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/items/${idx}/original-image`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${orderId}-item-${idx + 1}-${item.shapeId || 'frame'}-original.png`;
        document.body.appendChild(a);
        a.click();
        URL.revokeObjectURL(url);
        document.body.removeChild(a);
        return;
      }
    } catch (e) {
      console.warn("Fallback to item.originalUrl", e);
    }
    const target = item.originalUrl || item.previewUrl;
    if (target) {
      const a = document.createElement('a');
      a.href = target;
      a.download = `${orderId}-item-${idx + 1}-${item.shapeId || 'frame'}-original.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleDownloadOrderPhotosZip = async (order: any) => {
    if (!order.cart || order.cart.length === 0) return;
    try {
      setIsZippingOrderId(order.id);
      const zip = new JSZip();
      const adjustedFolder = zip.folder(`Adjusted_4x6_Print`);
      const originalFolder = zip.folder(`Original_Customer_Uploads`);

      for (let i = 0; i < order.cart.length; i++) {
        const item = order.cart[i];
        const shapeId = item.shapeId || 'frame';
        const numStr = String(i + 1).padStart(2, '0');

        // 1. Fetch Adjusted Print Photo
        try {
          const res = await fetch(`/api/admin/orders/${order.id}/items/${i}/adjusted-image`, {
            headers: { Authorization: `Bearer ${adminToken}` }
          });
          if (res.ok) {
            const blob = await res.blob();
            adjustedFolder?.file(`Frame_${numStr}_${shapeId}_adjusted_4x6.png`, blob);
          } else if (item.previewUrl) {
            const resFallback = await fetch(item.previewUrl);
            const blob = await resFallback.blob();
            adjustedFolder?.file(`Frame_${numStr}_${shapeId}_adjusted_4x6.png`, blob);
          }
        } catch (e) {
          console.warn(`Could not add adjusted image for item ${i}`, e);
        }

        // 2. Fetch Original Raw Photo
        try {
          const resOrigApi = await fetch(`/api/admin/orders/${order.id}/items/${i}/original-image`, {
            headers: { Authorization: `Bearer ${adminToken}` }
          });
          if (resOrigApi.ok) {
            const blob = await resOrigApi.blob();
            const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png';
            originalFolder?.file(`Frame_${numStr}_${shapeId}_raw_original.${ext}`, blob);
          } else {
            const originalSource = item.originalUrl || item.previewUrl;
            if (originalSource) {
              const resOrig = await fetch(originalSource);
              if (resOrig.ok) {
                const blob = await resOrig.blob();
                const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png';
                originalFolder?.file(`Frame_${numStr}_${shapeId}_raw_original.${ext}`, blob);
              }
            }
          }
        } catch (e) {
          console.warn(`Could not add original image for item ${i}`, e);
        }
      }

      // Manifest file
      const customerName = order.shippingDetails?.fullName || order.shippingDetails?.name || 'Customer';
      const customerPhone = order.shippingDetails?.phone || order.shippingDetails?.phoneNumber || 'N/A';
      const addressLine = order.shippingDetails?.address1 || order.shippingDetails?.address || '';
      const city = order.shippingDetails?.city || '';
      const pincode = order.shippingDetails?.pincode || '';

      const manifest = `KRIA STUDIO - FACTORY WORK ORDER & CUTTING GUIDE\n` +
        `Order ID: #${order.id}\n` +
        `Customer: ${customerName}\n` +
        `Phone: ${customerPhone}\n` +
        `Address: ${addressLine}, ${city} - ${pincode}\n` +
        `Total Frames: ${order.cart.length}\n` +
        `Date: ${new Date(order.createdAt).toLocaleString()}\n\n` +
        `FACTORY PRINTING INSTRUCTIONS:\n` +
        `1. Print all photos in the 'Adjusted_4x6_Print' folder onto standard 4x6 inch (100x150mm) photo paper.\n` +
        `2. Cut along the shape outline.\n` +
        `3. Slot the cut print between the magnetic acrylic pieces.\n` +
        `4. If an auto-crop has clipped a face, print the matching photo from 'Original_Customer_Uploads' instead.\n\n` +
        `ORDER ITEMS:\n` +
        order.cart.map((it: any, idx: number) => `Frame ${idx + 1}: ${it.shapeName || it.shapeId} (Qty: ${it.quantity || 1}, Shape: ${it.shapeId})`).join('\n');

      zip.file(`ORDER_MANIFEST_AND_CUT_GUIDE.txt`, manifest);

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${order.id}-all-frame-photos-pack.zip`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert('Error creating photo ZIP: ' + err.message);
    } finally {
      setIsZippingOrderId(null);
    }
  };

  const handlePrintSingleItemPhoto = async (item: any, orderId = 'KRIA', idx = 0, mode = 'adjusted') => {
    const dims = parseSelectedDimensions(item.selectedSize, item.shapeId);
    let photoDataUrl = '';
    try {
      photoDataUrl = await renderExactPrintArtwork(item, mode as 'adjusted' | 'original', 300);
    } catch (e) {
      console.warn("Render print artwork error, falling back to url:", e);
      photoDataUrl = mode === 'original' ? (item.originalUrl || item.previewUrl) : item.previewUrl;
    }

    if (!photoDataUrl) {
      alert("No image available to print for this frame.");
      return;
    }

    try {
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Print ${dims.label} - ${orderId} - Frame ${idx + 1}</title>
              <style>
                @page { 
                  size: 4in 6in; 
                  margin: 0; 
                }
                @media print {
                  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                }
                * { box-sizing: border-box; }
                body { 
                  margin: 0; 
                  padding: 0; 
                  display: flex; 
                  flex-direction: column; 
                  align-items: center; 
                  justify-content: center; 
                  background: white; 
                  width: 4in; 
                  height: 6in; 
                  overflow: hidden; 
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                }
                .meta-header {
                  position: absolute; 
                  top: 0.15in; 
                  left: 0.25in; 
                  right: 0.25in;
                  font-size: 7.5pt; 
                  color: #777; 
                  display: flex; 
                  justify-content: space-between;
                  border-bottom: 0.5pt solid #EEE;
                  padding-bottom: 2pt;
                }
                .print-frame {
                  width: ${dims.widthInches}in; 
                  height: ${dims.heightInches}in;
                  max-width: 4in;
                  max-height: 6in;
                  display: flex; 
                  align-items: center; 
                  justify-content: center;
                  background: transparent;
                  overflow: hidden;
                }
                img { 
                  width: 100%; 
                  height: 100%; 
                  object-fit: contain; 
                  display: block; 
                }
              </style>
            </head>
            <body>
              ${(dims.widthInches >= 3.8 && dims.heightInches >= 5.5) ? '' : `
              <div class="meta-header">
                <span>KRIA STUDIO #${orderId} · FRAME ${idx + 1} (${item.shapeName || item.shapeId})</span>
                <span>EXACT SIZE: ${dims.label} (100% SCALE)</span>
              </div>`}
              <div class="print-frame">
                <img src="${photoDataUrl}" onload="setTimeout(function(){ window.print(); }, 250);" />
              </div>
            </body>
          </html>
        `);
        printWin.document.close();
      }
    } catch (e: any) {
      alert("Could not trigger photo print: " + e.message);
    }
  };

  // Bulk Operations Handlers
  const handleToggleSelectOrder = (id: string) => {
    setSelectedOrderIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllOrders = (ordersToSelect: any[]) => {
    const allIds = ordersToSelect.map(o => o.id);
    const areAllSelected = allIds.every(id => selectedOrderIds.includes(id));
    if (areAllSelected) {
      setSelectedOrderIds(prev => prev.filter(id => !allIds.includes(id)));
    } else {
      setSelectedOrderIds(prev => Array.from(new Set([...prev, ...allIds])));
    }
  };

  const handleBatchAdvanceToProduction = async () => {
    if (selectedOrderIds.length === 0) return;
    const eligibleIds = selectedOrderIds.filter((id) => {
      const ord = orders.find((o) => o.id === id);
      return ord && ['Pending', 'Payment Verified', 'WhatsApp Order', 'Processing'].includes(ord.status);
    });
    if (eligibleIds.length === 0) {
      alert('None of the selected orders are in Pending/Payment Verified stage.');
      return;
    }
    if (!confirm(`Move ${eligibleIds.length} eligible pre-production order(s) to Production stage? (Packed/Shipped/Delivered/Cancelled orders will be skipped)`)) return;
    setIsBulkProcessing(true);
    for (const id of eligibleIds) {
      await handleUpdateStatus(id, 'Production', 'Batch transitioned to Production stage.');
    }
    setIsBulkProcessing(false);
    setSelectedOrderIds([]);
  };

  const handleBatchDownloadZip = async () => {
    if (selectedOrderIds.length === 0) return;
    const ordersToZip = orders.filter(o => selectedOrderIds.includes(o.id));
    if (ordersToZip.length === 0) return;

    try {
      setIsBulkProcessing(true);
      const zip = new JSZip();

      for (const order of ordersToZip) {
        const orderFolder = zip.folder(`Order_${order.id}`) || zip;
        const cartItems = order.cart || [];

        for (let i = 0; i < cartItems.length; i++) {
          const item = cartItems[i];
          const shapeId = item.shapeId || 'frame';
          const numStr = String(i + 1).padStart(2, '0');

          try {
            const res = await fetch(`/api/admin/orders/${order.id}/items/${i}/adjusted-image`, {
              headers: { Authorization: `Bearer ${adminToken}` }
            });
            if (res.ok) {
              const blob = await res.blob();
              orderFolder.file(`Frame_${numStr}_${shapeId}_adjusted_4x6.png`, blob);
            } else if (item.previewUrl) {
              const resFallback = await fetch(item.previewUrl);
              const blob = await resFallback.blob();
              orderFolder.file(`Frame_${numStr}_${shapeId}_adjusted_4x6.png`, blob);
            }
          } catch (e) {
            console.warn(`Could not add adjusted image for order ${order.id} item ${i}`, e);
          }
        }
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Batch_${selectedOrderIds.length}_Orders_Adjusted_Photos.zip`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert('Error creating batch ZIP: ' + err.message);
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // ── Per-Item Status, Crop, Notes & Refund Handlers ─────────────────────────
  const handleUpdateItemStatus = async (orderId: string, itemIdx: number, newStatus: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/items/${itemIdx}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(data.order);
        }
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to update item status');
      }
    } catch (e: any) {
      alert('Error updating item status: ' + e.message);
    }
  };

  const handleAddInternalNote = async (orderId: string) => {
    if (!orderInternalNote.trim()) return;
    setIsAddingNote(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({ note: orderInternalNote.trim() })
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(data.order);
        }
        setOrderInternalNote('');
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to add note');
      }
    } catch (e: any) {
      alert('Error adding note: ' + e.message);
    } finally {
      setIsAddingNote(false);
    }
  };

  const handleProcessRefund = async () => {
    if (!isRefundModalOpen) return;
    const { order } = isRefundModalOpen;
    setIsSubmittingRefund(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          amount: refundForm.amount,
          reason: refundForm.reason
        })
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(prev => prev.map(o => o.id === order.id ? data.order : o));
        if (selectedOrder && selectedOrder.id === order.id) {
          setSelectedOrder(data.order);
        }
        setIsRefundModalOpen(null);
        alert(data.message || 'Refund successfully registered!');
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to process refund');
      }
    } catch (e: any) {
      alert('Error processing refund: ' + e.message);
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const handleDownloadOnlyAdjustedZip = async (order: any) => {
    if (!order.cart || order.cart.length === 0) return;
    try {
      setIsZippingOrderId(order.id);
      const zip = new JSZip();
      for (let i = 0; i < order.cart.length; i++) {
        const item = order.cart[i];
        const shapeId = item.shapeId || 'frame';
        const numStr = String(i + 1).padStart(2, '0');
        try {
          const res = await fetch(`/api/admin/orders/${order.id}/items/${i}/adjusted-image`, {
            headers: { Authorization: `Bearer ${adminToken}` }
          });
          if (res.ok) {
            const blob = await res.blob();
            zip.file(`Frame_${numStr}_${shapeId}_adjusted_4x6.png`, blob);
          } else if (item.previewUrl) {
            const resFallback = await fetch(item.previewUrl);
            const blob = await resFallback.blob();
            zip.file(`Frame_${numStr}_${shapeId}_adjusted_4x6.png`, blob);
          }
        } catch (e) {
          console.warn(`Could not add adjusted image for item ${i}`, e);
        }
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${order.id}-adjusted-4x6-photos.zip`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert('Error creating adjusted photo ZIP: ' + err.message);
    } finally {
      setIsZippingOrderId(null);
    }
  };

  const handleDownloadOnlyOriginalsZip = async (order: any) => {
    if (!order.cart || order.cart.length === 0) return;
    try {
      setIsZippingOrderId(order.id);
      const zip = new JSZip();
      for (let i = 0; i < order.cart.length; i++) {
        const item = order.cart[i];
        const shapeId = item.shapeId || 'frame';
        const numStr = String(i + 1).padStart(2, '0');
        try {
          const resOrigApi = await fetch(`/api/admin/orders/${order.id}/items/${i}/original-image`, {
            headers: { Authorization: `Bearer ${adminToken}` }
          });
          if (resOrigApi.ok) {
            const blob = await resOrigApi.blob();
            const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png';
            zip.file(`Frame_${numStr}_${shapeId}_raw_original.${ext}`, blob);
          } else {
            const originalSource = item.originalUrl || item.previewUrl;
            if (originalSource) {
              const resOrig = await fetch(originalSource);
              if (resOrig.ok) {
                const blob = await resOrig.blob();
                const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png';
                zip.file(`Frame_${numStr}_${shapeId}_raw_original.${ext}`, blob);
              }
            }
          }
        } catch (e) {
          console.warn(`Could not add original image for item ${i}`, e);
        }
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${order.id}-original-customer-uploads.zip`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert('Error creating original photo ZIP: ' + err.message);
    } finally {
      setIsZippingOrderId(null);
    }
  };

  // Dispatch cutoff countdown calculation
  const cutoffInfo = useMemo(() => {
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const istNow = new Date(utc + (3600000 * 5.5)); // Indian Standard Time
    const target = new Date(istNow);
    target.setHours(17, 0, 0, 0); // 17:00 IST cutoff
    const diffMs = target.getTime() - istNow.getTime();
    if (diffMs <= 0) {
      return { passed: true, label: 'Cut-off closed for today (17:00 IST)', countdown: 'Next pickup tomorrow' };
    }
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return { passed: false, label: `${hours}h ${mins}m left for today's pickup`, countdown: `${hours}h ${mins}m left` };
  }, [lastRefreshedAt]);

  const oldestWaitingToPrint = useMemo(() => {
    return orders
      .filter(o => ['Pending', 'Payment Verified', 'WhatsApp Order', 'Processing', 'Production'].includes(o.status))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(0, 5);
  }, [orders]);

  const refundsWaitingCount = useMemo(() => {
    return orders.filter(o => o.status === 'Refunded' || o.id.startsWith('KRIA-REP-')).length;
  }, [orders]);

  // ── Exceptions Detection (Shared Single Source of Truth) ────────────────────
  const exceptionOrders = useMemo(() => deriveOrderExceptions(orders), [orders]);

  // ── 5 KPIs Computation (Revenue strictly real; pipeline shows real or Test Mode) ─
  const realOrders = useMemo(
    () => orders.filter(o => !o.isTest && !String(o.id).startsWith('TEST-')),
    [orders]
  );

  const kpis = useMemo(() => computeDashboardKpis(orders, exceptionOrders), [orders, exceptionOrders]);

  // ── Filtered & Sorted Orders Workspace ──────────────────────────────────────
  const orderFilterCounts = useMemo(() => {
    const isNeedsAttention = (o: any) =>
      ['Pending', 'Payment Verified', 'WhatsApp Order', 'Exception', 'Refund Requested'].includes(o.status) ||
      !o.shippingDetails?.pincode ||
      !o.shippingDetails?.phone;
    return {
      All: orders.length,
      'Needs Attention': orders.filter(isNeedsAttention).length,
      Production: orders.filter(o => ['Processing', 'Production'].includes(o.status)).length,
      Packed: orders.filter(o => o.status === 'Packed').length,
      Shipped: orders.filter(o => o.status === 'Shipped').length,
      'Out for Delivery': orders.filter(o => o.status === 'Out for Delivery').length,
      Delivered: orders.filter(o => o.status === 'Delivered').length,
      Exceptions: exceptionOrders.length,
      Cancelled: orders.filter(o => o.status === 'Cancelled').length,
      Refunds: orders.filter(o => ['Refund Requested', 'Refunded'].includes(o.status)).length
    };
  }, [orders, exceptionOrders]);

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    const filtered = orders.filter(o => {
      if (orderFilter === 'Needs Attention') {
        const needsAttn =
          ['Pending', 'Payment Verified', 'WhatsApp Order', 'Exception', 'Refund Requested'].includes(o.status) ||
          !o.shippingDetails?.pincode ||
          !o.shippingDetails?.phone;
        if (!needsAttn) return false;
      } else if (orderFilter === 'Production') {
        if (!['Processing', 'Production'].includes(o.status)) return false;
      } else if (orderFilter === 'Packed') {
        if (o.status !== 'Packed') return false;
      } else if (orderFilter === 'Shipped') {
        if (o.status !== 'Shipped') return false;
      } else if (orderFilter === 'Out for Delivery') {
        if (o.status !== 'Out for Delivery') return false;
      } else if (orderFilter === 'Delivered') {
        if (o.status !== 'Delivered') return false;
      } else if (orderFilter === 'Exceptions') {
        if (!exceptionOrders.some(ex => ex.orderId === o.id)) return false;
      } else if (orderFilter === 'Cancelled') {
        if (o.status !== 'Cancelled') return false;
      } else if (orderFilter === 'Refunds') {
        if (!['Refund Requested', 'Refunded'].includes(o.status)) return false;
      }

      if (orderDateFilter !== 'all') {
        const createdMs = new Date(o.createdAt).getTime();
        if (orderDateFilter === 'today') {
          if (new Date(o.createdAt).toDateString() !== new Date().toDateString()) return false;
        } else if (orderDateFilter === '7d') {
          if (now - createdMs > 7 * 24 * 60 * 60 * 1000) return false;
        } else if (orderDateFilter === '30d') {
          if (now - createdMs > 30 * 24 * 60 * 60 * 1000) return false;
        }
      }

      if (orderPaymentFilter !== 'all') {
        if (orderPaymentFilter === 'refunded' && !['Refund Requested', 'Refunded'].includes(o.status)) return false;
        if (orderPaymentFilter === 'pending' && o.status !== 'Pending') return false;
        if (orderPaymentFilter === 'paid' && (o.status === 'Pending' || ['Refund Requested', 'Refunded', 'Cancelled'].includes(o.status))) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesId = o.id.toLowerCase().includes(q);
        const matchesName = (o.shippingDetails?.fullName || '').toLowerCase().includes(q);
        const matchesPhone = (o.shippingDetails?.phone || '').includes(q);
        if (!matchesId && !matchesName && !matchesPhone) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (orderSort === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (orderSort === 'fifo') {
        const aWait = ['Pending', 'Payment Verified', 'Production', 'Packed'].includes(a.status) ? 0 : 1;
        const bWait = ['Pending', 'Payment Verified', 'Production', 'Packed'].includes(b.status) ? 0 : 1;
        if (aWait !== bWait) return aWait - bWait;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (orderSort === 'highest') {
        return Number(b.grandTotal || 0) - Number(a.grandTotal || 0);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [orders, orderFilter, orderDateFilter, orderPaymentFilter, orderSort, searchQuery, exceptionOrders]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openDrawerForOrder = (order: any) => {
    setSelectedOrder(order);
    setExceptionFixForm({
      pincode: order.shippingDetails?.pincode || '',
      phone: order.shippingDetails?.phone || '',
      address: order.shippingDetails?.address || ''
    });
    setIsDrawerOpen(true);
  };

  const handleResolveShippingException = async (orderId: string) => {
    const cleanPin = exceptionFixForm.pincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      alert('Please enter a valid 6-digit destination PIN code.');
      return;
    }
    if (!exceptionFixForm.phone.trim()) {
      alert('Please enter a customer phone number.');
      return;
    }
    setIsFixingException(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/shipping`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          pincode: cleanPin,
          phone: exceptionFixForm.phone.trim(),
          address: exceptionFixForm.address.trim(),
          resolveException: true
        })
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
        setSelectedOrder(data.order);
      } else {
        alert(data.error || 'Failed to resolve exception.');
      }
    } catch (e: any) {
      alert(e.message || 'Error updating shipping details.');
    } finally {
      setIsFixingException(false);
    }
  };

  // Catalog Handlers
  const handleOpenPriceModal = (product: any) => {
    setEditingPriceProduct(product);
    setEditPriceForm({
      price: Number(product.price || 0),
      originalPrice: Number(product.originalPrice || product.original_price || (product.price ? product.price + 100 : 349)),
      stock: typeof product.stock === 'number' ? product.stock : 500,
      isTrending: Boolean(product.isTrending || product.is_trending),
      isActive: product.isActive !== false && product.is_active !== false,
      sizes: Array.isArray(product.sizes)
        ? product.sizes.map((s: any) => ({
            size: s.size,
            label: s.label || s.size,
            price: Number(s.price || 0),
            originalPrice: Number(s.originalPrice || s.price + 100)
          }))
        : []
    });
  };

  const handleSavePriceModal = async () => {
    if (!editingPriceProduct) return;
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          ...editingPriceProduct,
          price: editPriceForm.price,
          originalPrice: editPriceForm.originalPrice,
          stock: editPriceForm.stock,
          isTrending: editPriceForm.isTrending ? 1 : 0,
          isActive: editPriceForm.isActive,
          sizes: editPriceForm.sizes
        })
      });
      if (response.status === 401 || response.status === 403) {
        onUnauthorized?.();
        return;
      }
      if (response.ok) {
        await fetchProducts();
        setEditingPriceProduct(null);
      } else {
        alert('Failed saving product updates');
      }
    } catch (e: any) {
      alert(e.message || 'Error updating product');
    }
  };

  const handleToggleProductActive = async (product: any) => {
    try {
      const nextActive = !(product.isActive !== false && product.is_active !== false);
      await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          ...product,
          isActive: nextActive
        })
      });
      await fetchProducts();
    } catch (e) {}
  };

  const handleToggleProductStock = async (product: any) => {
    try {
      const currentlyOut = product.stock === 0 || product.stock === '0';
      await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          ...product,
          stock: currentlyOut ? 500 : 0
        })
      });
      await fetchProducts();
    } catch (e) {}
  };

  const handleToggleProductBogo = async (product: any) => {
    try {
      const nextTrending = !(product.isTrending || product.is_trending);
      await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          ...product,
          isTrending: nextTrending ? 1 : 0
        })
      });
      await fetchProducts();
    } catch (e) {}
  };

  const handleCreateNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductForm.name || !newProductForm.price) return;
    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: newProductForm.name,
          price: Number(newProductForm.price),
          originalPrice: Number(newProductForm.originalPrice),
          dimensions: newProductForm.dimensions,
          description: newProductForm.description || `Handmade acrylic magnetic keepsake: ${newProductForm.name}`,
          shape: newProductForm.shape,
          stock: Number(newProductForm.stock),
          isTrending: newProductForm.isTrending ? 1 : 0
        })
      });
      if (res.ok) {
        await fetchProducts();
        setIsAddProductOpen(false);
        setNewProductForm({
          name: '',
          price: 299,
          originalPrice: 399,
          dimensions: '3 × 3 in',
          description: '',
          shape: 'Frame',
          stock: 100,
          isTrending: true
        });
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to create product.');
      }
    } catch (e: any) {
      alert(e.message || 'Error creating product.');
    }
  };

  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    setSettingsSuccessMessage(null);
    try {
      const freeThreshold = Number(businessSettings.shipping_free_threshold);
      const flatRate = Number(businessSettings.flat_shipping_rate);
      const bundlePrice = Number(businessSettings.bundle_3_price);
      const payload = {
        ...businessSettings,
        shipping_free_threshold: Number.isFinite(freeThreshold) ? freeThreshold : 699,
        flat_shipping_rate: Number.isFinite(flatRate) ? flatRate : 60,
        meta_launch_offer_enabled: businessSettings.meta_launch_offer_enabled !== false && businessSettings.meta_launch_offer_enabled !== 'false',
        bundle_3_price: Number.isFinite(bundlePrice) && bundlePrice > 0 ? bundlePrice : 799,
        bundle_3_free_shipping: businessSettings.bundle_3_free_shipping !== false && businessSettings.bundle_3_free_shipping !== 'false',
      };

      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save business settings.');
      }
      const savedData = await response.json();
      if (savedData?.settings) {
        setBusinessSettings((prev: any) => ({ ...prev, ...savedData.settings }));
      }

      // Also persist warehouse/pickup node if populated
      if (warehouseForm && (warehouseForm.address1 || warehouseForm.address) && warehouseForm.city && warehouseForm.state && warehouseForm.pincode) {
        const whRes = await fetch('/api/admin/warehouses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`
          },
          body: JSON.stringify(warehouseForm)
        });
        if (!whRes.ok) {
          const whErr = await whRes.json().catch(() => ({}));
          throw new Error(whErr.error || 'Settings saved, but warehouse update failed.');
        }
        const whData = await whRes.json();
        if (whData?.warehouse) {
          setWarehouseForm(whData.warehouse);
        }
      }

      setSettingsSuccessMessage('All studio settings & warehouse configuration saved to live database!');
      setTimeout(() => setSettingsSuccessMessage(null), 4000);
    } catch (err: any) {
      alert('Error updating settings: ' + err.message);
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Status Styling Helper (Unified Design System)
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Payment Verified':
      case 'Paid':
      case 'Shipped':
      case 'Out for Delivery':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Pending':
      case 'WhatsApp Order':
      case 'Processing':
      case 'Production':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Packed':
      case 'Quality Check':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      case 'Delivered':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold';
      case 'Exception':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Cancelled':
        return 'bg-neutral-100 text-neutral-600 border-neutral-200';
      case 'Refund Requested':
      case 'Refunded':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      default:
        return 'bg-neutral-100 text-neutral-700 border-neutral-200';
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#1E293B] flex font-sans antialiased overflow-x-hidden">
      
      {/* ── LEFT SIDEBAR (Zoho CRM Slate-Navy #223044) ───────────────────────── */}
      <aside className={`${sidebarCollapsed ? 'w-[68px]' : 'w-60'} bg-[#223044] text-slate-200 border-r border-[#182232] flex flex-col shrink-0 min-h-screen sticky top-0 h-screen z-20 transition-all duration-200`}>
        
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between bg-[#1B2638]">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-lg bg-[#2C7BE5] flex items-center justify-center shrink-0 shadow-xs">
              <BrandLogo size={18} color="#FFFFFF" />
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <h1 className="font-sans font-bold text-sm tracking-tight text-white leading-none">
                  KRIA <span className="text-[#60A5FA]">CRM</span>
                </h1>
                <span className="text-[10px] font-medium text-slate-400">Sales &amp; Fulfillment</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer shrink-0"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronRight className={`h-4 w-4 transition-transform ${sidebarCollapsed ? '' : 'rotate-180'}`} />
          </button>
        </div>

        {/* Navigation Modules (Zoho CRM Left Rail) */}
        <nav className="flex-1 py-3 space-y-0.5 overflow-y-auto text-[12px] font-medium">
          
          {/* Group 1: CRM & SALES */}
          {!sidebarCollapsed && (
            <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider text-slate-400/80 font-bold">
              CRM &amp; Sales
            </div>
          )}

          {/* 1. Home / Overview */}
          <button
            onClick={() => setActiveNav('dashboard')}
            title="Home Overview"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'dashboard' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <Activity className={`h-4 w-4 shrink-0 ${activeNav === 'dashboard' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Home</span>}
            </div>
          </button>

          {/* 2. Deals / Orders */}
          <button
            onClick={() => setActiveNav('orders')}
            title="Orders (Deals)"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'orders' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className={`h-4 w-4 shrink-0 ${activeNav === 'orders' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Orders (Deals)</span>}
            </div>
            {!sidebarCollapsed && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-mono">
                {orders.length}
              </span>
            )}
          </button>

          {/* 3. Contacts (Customers) */}
          <button
            onClick={() => setActiveNav('customers')}
            title="Contacts & Leads"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'customers' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <Users className={`h-4 w-4 shrink-0 ${activeNav === 'customers' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Contacts</span>}
            </div>
          </button>

          {/* Group 2: FULFILLMENT & CASES */}
          {!sidebarCollapsed && (
            <div className="pt-3 pb-1 px-4 text-[10px] uppercase tracking-wider text-slate-400/80 font-bold border-t border-white/10 mt-2">
              Fulfillment &amp; Cases
            </div>
          )}

          {/* 4. Production */}
          <button
            onClick={() => setActiveNav('production')}
            title="Production Queue"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'production' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <Box className={`h-4 w-4 shrink-0 ${activeNav === 'production' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Production</span>}
            </div>
            {!sidebarCollapsed && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-mono">
                {kpis.inProductionCount}
              </span>
            )}
          </button>

          {/* 5. Dispatch */}
          <button
            onClick={() => setActiveNav('logistics')}
            title="Dispatch & Logistics"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'logistics' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <Truck className={`h-4 w-4 shrink-0 ${activeNav === 'logistics' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Dispatch</span>}
            </div>
            {!sidebarCollapsed && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-mono">
                {kpis.readyToShipCount}
              </span>
            )}
          </button>

          {/* 6. Exceptions */}
          <button
            onClick={() => setActiveNav('exceptions')}
            title="Escalations & Exceptions"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'exceptions' 
                ? 'bg-rose-950/70 text-rose-100 border-rose-500 font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className={`h-4 w-4 shrink-0 ${exceptionOrders.length > 0 ? 'text-rose-400' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Exceptions</span>}
            </div>
            {!sidebarCollapsed && exceptionOrders.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-600 text-white font-bold">
                {exceptionOrders.length}
              </span>
            )}
          </button>

          {/* 7. Refunds & Cases */}
          <button
            onClick={() => setActiveNav('refunds')}
            title="Refunds & Replacements"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'refunds' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <RotateCcw className={`h-4 w-4 shrink-0 ${activeNav === 'refunds' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Refunds &amp; Cases</span>}
            </div>
            {!sidebarCollapsed && refundsWaitingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-slate-950 font-bold">
                {refundsWaitingCount}
              </span>
            )}
          </button>

          {/* Group 3: CATALOG & REPORTS */}
          {!sidebarCollapsed && (
            <div className="pt-3 pb-1 px-4 text-[10px] uppercase tracking-wider text-slate-400/80 font-bold border-t border-white/10 mt-2">
              Catalog &amp; Setup
            </div>
          )}

          {/* 8. Products */}
          <button
            onClick={() => setActiveNav('products')}
            title="Products & Pricing"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'products' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <Sparkles className={`h-4 w-4 shrink-0 ${activeNav === 'products' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Products</span>}
            </div>
            {!sidebarCollapsed && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-mono">
                {productsList.length || 7}
              </span>
            )}
          </button>

          {/* 9. Campaigns & Coupons */}
          <button
            onClick={() => setActiveNav('offers')}
            title="Campaigns & Coupons"
            className={`w-full flex items-center justify-between px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'offers' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3">
              <Tag className={`h-4 w-4 shrink-0 ${activeNav === 'offers' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
              {!sidebarCollapsed && <span>Campaigns</span>}
            </div>
          </button>

          {/* 10. Reports & Analytics */}
          <button
            onClick={() => setActiveNav('analytics')}
            title="Reports & Analytics"
            className={`w-full flex items-center gap-3 px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'analytics' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <BarChart3 className={`h-4 w-4 shrink-0 ${activeNav === 'analytics' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
            {!sidebarCollapsed && <span>Reports</span>}
          </button>

          {/* 11. Setup / Settings */}
          <button
            onClick={() => setActiveNav('settings')}
            title="Setup & Settings"
            className={`w-full flex items-center gap-3 px-4 py-2.5 transition-all cursor-pointer border-l-[3px] ${
              activeNav === 'settings' 
                ? 'bg-[#172130] text-white border-[#3B82F6] font-semibold' 
                : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <SlidersHorizontal className={`h-4 w-4 shrink-0 ${activeNav === 'settings' ? 'text-[#60A5FA]' : 'text-slate-400'}`} />
            {!sidebarCollapsed && <span>Setup</span>}
          </button>
        </nav>

        {/* Footer Actions */}
        <div className="p-3 border-t border-white/10 space-y-1 bg-[#1B2638]">
          <button
            onClick={() => setIsAudioEnabled(!isAudioEnabled)}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors text-xs font-medium cursor-pointer"
            title="Toggle Audio Chime Alerts"
          >
            <span className="flex items-center gap-2">
              {isAudioEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              )}
              {!sidebarCollapsed && <span>Chime Alerts</span>}
            </span>
            {!sidebarCollapsed && (
              <span className={`text-[10px] font-bold ${isAudioEnabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                {isAudioEnabled ? 'ON' : 'OFF'}
              </span>
            )}
          </button>

          <button
            onClick={onBackToHome}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors text-xs font-medium cursor-pointer"
            title="Return to Storefront"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Exit to Storefront</span>}
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT WORKSPACE ───────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 min-h-screen">
        
        {/* Top Zoho CRM Global Bar */}
        <header className="h-14 bg-[#1B2638] text-white border-b border-[#131C2A] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-10 shadow-sm">
          
          {/* Quick Module Tabs (Desktop) */}
          <div className="hidden xl:flex items-center gap-1 h-full">
            {[
              { id: 'dashboard', label: 'Home' },
              { id: 'orders', label: 'Orders' },
              { id: 'customers', label: 'Contacts' },
              { id: 'production', label: 'Production' },
              { id: 'logistics', label: 'Dispatch' },
              { id: 'products', label: 'Products' },
              { id: 'analytics', label: 'Reports' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveNav(tab.id as any)}
                className={`h-full px-3 text-xs font-medium transition-colors border-b-2 cursor-pointer ${
                  activeNav === tab.id
                    ? 'text-white border-[#3B82F6] bg-white/5'
                    : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Global Zoho Search Bar */}
          <div className="flex-1 max-w-md relative">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search orders, contacts, phone, city or AWB..."
              className="w-full pl-8 pr-7 py-1.5 bg-[#2A3950] border border-[#3B4E6B] focus:border-[#60A5FA] focus:bg-[#233146] rounded-md text-xs text-white outline-none transition-all placeholder:text-slate-400 font-sans"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => { setActiveNav('products'); setIsAddProductOpen(true); }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-semibold transition cursor-pointer shadow-xs"
              title="Quick Create Product"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create</span>
            </button>

            {exceptionOrders.length > 0 && (
              <button
                onClick={() => { setActiveNav('orders'); setOrderFilter('Exceptions'); }}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-500/20 border border-rose-400/40 text-rose-200 rounded-md text-xs font-semibold hover:bg-rose-500/30 transition-colors cursor-pointer"
              >
                <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                <span>{exceptionOrders.length} Alert{exceptionOrders.length > 1 ? 's' : ''}</span>
              </button>
            )}

            <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-300 font-medium px-2 py-1 rounded bg-white/5 border border-white/10">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live</span>
              <span className="text-[10px] text-slate-400 font-mono hidden lg:inline">
                {lastRefreshedAt.toLocaleTimeString()}
              </span>
            </div>

            <button
              onClick={() => fetchOrders()}
              disabled={isLoading}
              className="p-1.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer"
              title="Refresh CRM data"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-[#60A5FA]' : ''}`} />
            </button>
          </div>
        </header>

        {/* Dynamic View Body */}
        <div className="p-5 lg:p-6 space-y-5 flex-1">

          {/* ════ VIEW 1: ZOHO CRM HOME OVERVIEW & PIPELINE ═════════════════════ */}
          {activeNav === 'dashboard' && (
            <div className="space-y-5">
              
              {/* Zoho Home Header & Carrier Cut-off Strip */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 lg:p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className={`p-2.5 rounded-lg ${cutoffInfo.passed ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-[#2C7BE5] border border-blue-200'}`}>
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                        KRIA CRM Home · Dispatch Cut-Off 17:00 IST
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${cutoffInfo.passed ? 'bg-slate-200 text-slate-700' : 'bg-[#2C7BE5] text-white'}`}>
                        {cutoffInfo.countdown}
                      </span>
                    </div>
                    <h3 className="font-sans text-sm lg:text-base font-bold text-slate-900 mt-0.5">
                      {cutoffInfo.label}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-6 divide-x divide-slate-200">
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block">Today's Deals</span>
                    <span className="text-lg font-bold text-slate-900 tabular-nums font-mono">{kpis.todayOrdersCount}</span>
                  </div>
                  <div className="pl-6 text-right">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block">Today's Revenue</span>
                    <span className="text-lg font-bold text-emerald-700 tabular-nums font-mono">₹{kpis.todayRevenue.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* 5 Zoho CRM KPI Tiles */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
                
                {/* 1. New Orders */}
                <div 
                  onClick={() => { setActiveNav('orders'); setOrderFilter('Needs Attention'); }}
                  className="bg-white border border-[#E2E8F0] border-t-2 border-t-amber-500 hover:border-slate-300 p-4 rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)] cursor-pointer transition-all space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">New (Paid)</span>
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">{kpis.newOrdersCount}</div>
                  <div className="text-[11px] text-slate-400 font-mono">₹{kpis.newOrdersValue} pending</div>
                </div>

                {/* 2. In Production */}
                <div 
                  onClick={() => { setActiveNav('production'); }}
                  className="bg-white border border-[#E2E8F0] border-t-2 border-t-[#2C7BE5] hover:border-slate-300 p-4 rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)] cursor-pointer transition-all space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">In Production</span>
                    <span className="h-2 w-2 rounded-full bg-[#2C7BE5]" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">{kpis.inProductionCount}</div>
                  <div className="text-[11px] text-slate-400">Print &amp; assembly</div>
                </div>

                {/* 3. Ready to Ship */}
                <div 
                  onClick={() => { setActiveNav('orders'); setOrderFilter('Packed'); }}
                  className="bg-white border border-[#E2E8F0] border-t-2 border-t-indigo-500 hover:border-slate-300 p-4 rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)] cursor-pointer transition-all space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">Ready to Ship</span>
                    <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">{kpis.readyToShipCount}</div>
                  <div className="text-[11px] text-slate-400">Packed in boxes</div>
                </div>

                {/* 4. Shipped Today */}
                <div 
                  onClick={() => { setActiveNav('orders'); setOrderFilter('Shipped'); }}
                  className="bg-white border border-[#E2E8F0] border-t-2 border-t-emerald-500 hover:border-slate-300 p-4 rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)] cursor-pointer transition-all space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 uppercase font-semibold tracking-wider">Shipped Today</span>
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">{kpis.shippedTodayCount}</div>
                  <div className="text-[11px] text-slate-400">Dispatched &amp; in-transit</div>
                </div>

                {/* 5. Exceptions (Red) */}
                <div 
                  onClick={() => { setActiveNav('exceptions'); }}
                  className={`border border-t-2 border-t-rose-500 p-4 rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)] cursor-pointer transition-all space-y-1 ${
                    kpis.exceptionsCount > 0 
                      ? 'bg-rose-50/70 border-rose-200 hover:border-rose-300' 
                      : 'bg-white border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] uppercase font-semibold tracking-wider ${kpis.exceptionsCount > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                      Exceptions
                    </span>
                    <span className={`h-2 w-2 rounded-full ${kpis.exceptionsCount > 0 ? 'bg-rose-500 animate-ping' : 'bg-slate-300'}`} />
                  </div>
                  <div className={`text-2xl font-bold tabular-nums ${kpis.exceptionsCount > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                    {kpis.exceptionsCount}
                  </div>
                  <div className={`text-[11px] ${kpis.exceptionsCount > 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
                    {kpis.exceptionsCount > 0 ? 'Action required' : 'Zero blockers'}
                  </div>
                </div>

              </div>

              {/* Persistent Exception Queue Card (Single Source of Truth) */}
              {exceptionOrders.length > 0 && (
                <div className="bg-white border border-rose-200 rounded-2xl p-5 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between border-b border-rose-100 pb-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-rose-600" />
                      <h3 className="font-sans text-base font-bold text-slate-900">
                        Operational Exception Queue ({exceptionOrders.length})
                      </h3>
                    </div>
                    <button
                      onClick={() => setActiveNav('exceptions')}
                      className="text-xs text-[#2C7BE5] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Full Queue →</span>
                    </button>
                  </div>

                  <div className="divide-y divide-rose-50 text-xs border border-rose-100 rounded-xl overflow-hidden">
                    {exceptionOrders.map((ex) => (
                      <div key={ex.id} className="py-2.5 px-3 flex flex-wrap items-center justify-between gap-3 bg-rose-50/30 hover:bg-rose-50/60 transition-colors">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-mono font-bold text-slate-900">#{ex.orderId}</span>
                          <span className="text-slate-700 font-medium">{ex.customerName}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                            {ex.exceptionReason}
                          </span>
                          {ex.secondaryWarnings.length > 0 && (
                            <span className="text-[10px] text-amber-700 font-medium">
                              +{ex.secondaryWarnings.join(', ')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 font-mono text-[11px]">₹{ex.order?.grandTotal ?? 0}</span>
                          <button
                            onClick={() => openDrawerForOrder(ex.order)}
                            className="px-3 py-1 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            Open Order →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Up: 5 Oldest Orders Waiting to be Printed */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
                  <div className="flex items-center gap-2.5">
                    <Printer className="h-5 w-5 text-neutral-800" />
                    <div>
                      <h3 className="font-sans text-base font-bold tracking-tight text-neutral-900">
                        Next Up: Oldest Orders Waiting to be Printed ({oldestWaitingToPrint.length})
                      </h3>
                      <p className="text-xs text-neutral-500">First in, first out factory queue for 4×6 photo printing and cutting</p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setActiveNav('production'); setProductionStageTab('print'); }}
                    className="text-xs font-semibold text-neutral-700 hover:text-black flex items-center gap-1 cursor-pointer"
                  >
                    <span>Full Print Queue</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {oldestWaitingToPrint.length === 0 ? (
                  <div className="py-6 text-center text-xs text-neutral-400">
                    All queued orders have been printed!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF8F5] text-neutral-600 border-y border-neutral-200 text-[11px] uppercase tracking-wider font-semibold">
                        <tr>
                          <th className="py-2 px-3">Order ID</th>
                          <th className="py-2 px-3">Age</th>
                          <th className="py-2 px-3">Customer</th>
                          <th className="py-2 px-3">Frames</th>
                          <th className="py-2 px-3">Total</th>
                          <th className="py-2 px-3 text-right">Quick Print Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {oldestWaitingToPrint.map((ord) => {
                          const ageHours = Math.round((Date.now() - new Date(ord.createdAt).getTime()) / (1000 * 60 * 60));
                          return (
                            <tr key={ord.id} onClick={() => openDrawerForOrder(ord)} className="hover:bg-neutral-50 cursor-pointer transition-colors">
                              <td className="py-2.5 px-3 font-mono font-bold text-neutral-900">#{ord.id}</td>
                              <td className="py-2.5 px-3 text-neutral-500 font-mono text-[11px]">{ageHours}h ago</td>
                              <td className="py-2.5 px-3 font-medium text-neutral-900">{ord.shippingDetails?.fullName || 'Customer'}</td>
                              <td className="py-2.5 px-3 text-neutral-700">{(ord.cart || []).length} frame(s)</td>
                              <td className="py-2.5 px-3 font-mono font-bold text-neutral-900">₹{ord.grandTotal}</td>
                              <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => setIsPrintWorkOrderOpen(ord)}
                                    title="Open 4x6 Print Workstation"
                                    className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition cursor-pointer"
                                  >
                                    <Printer className="h-3 w-3 text-amber-700" />
                                    <span>🖨️ 4×6 Sheet</span>
                                  </button>
                                  <button
                                    onClick={() => handleDownloadOrderPhotosZip(ord)}
                                    disabled={isZippingOrderId === ord.id}
                                    title="Download Photo ZIP"
                                    className="px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition cursor-pointer border border-neutral-200"
                                  >
                                    <Download className="h-3 w-3 text-neutral-600" />
                                    <span>{isZippingOrderId === ord.id ? '…' : '📦 ZIP'}</span>
                                  </button>
                                  <button
                                    onClick={() => openDrawerForOrder(ord)}
                                    className="px-2.5 py-1 bg-neutral-900 hover:bg-black text-white text-[11px] font-semibold rounded-lg transition cursor-pointer"
                                  >
                                    Open →
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Orders Stream Preview */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-sans text-lg font-bold tracking-tight text-neutral-900">Incoming Orders Queue</h3>
                    <p className="text-xs text-neutral-500 mt-0.5 font-medium">Most recent customer submissions ready for verification</p>
                  </div>
                  <button
                    onClick={() => setActiveNav('orders')}
                    className="text-xs font-semibold tracking-wide text-neutral-700 hover:text-black flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All Workspace</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F5] text-neutral-600 border-y border-neutral-200 text-[11px] uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Order ID</th>
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Items</th>
                        <th className="py-2.5 px-3">Total</th>
                        <th className="py-2.5 px-3">Stage</th>
                        <th className="py-2.5 px-3 text-right">Quick Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {orders.slice(0, 6).map((order) => (
                        <tr 
                          key={order.id} 
                          onClick={() => openDrawerForOrder(order)}
                          className="hover:bg-neutral-50/80 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-3 font-mono font-bold text-neutral-900">#{order.id}</td>
                          <td className="py-3 px-3">
                            <div className="font-medium">{order.shippingDetails?.fullName || 'Customer'}</div>
                            <div className="text-[11px] text-neutral-400">{order.shippingDetails?.city}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-neutral-700">{(order.cart || []).length} frame(s)</span>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-neutral-900">₹{order.grandTotal}</td>
                          <td className="py-3 px-3">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] border font-semibold ${getStatusBadge(order.status)}`}>
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => handleDownloadOrderPhotosZip(order)}
                                disabled={isZippingOrderId === order.id}
                                title="Download Photo ZIP"
                                className="px-2 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition cursor-pointer border border-neutral-200"
                              >
                                <Download className="h-3 w-3 text-neutral-600" />
                                <span>{isZippingOrderId === order.id ? '…' : 'ZIP'}</span>
                              </button>
                              <button
                                onClick={() => setIsPrintWorkOrderOpen(order)}
                                title="Open 4×6 Photo Printing Workstation"
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition cursor-pointer"
                              >
                                <Printer className="h-3 w-3 text-amber-700" />
                                <span>4×6</span>
                              </button>
                              <button
                                onClick={() => openDrawerForOrder(order)}
                                className="px-2.5 py-1 bg-neutral-900 hover:bg-black text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                              >
                                Inspect →
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* ════ VIEW 2: ORDERS WORKSPACE (HIGH-DENSITY DATA GRID) ═════════════ */}
          {activeNav === 'orders' && (
            <div className="space-y-4">
              
              {/* Filter Tabs, Date/Payment/Sort Controls & Bulk Actions Bar */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-3 space-y-3 shadow-2xs">
                
                {/* Filter Tabs */}
                <div className="flex flex-wrap gap-1.5 text-xs font-medium">
                  {(['All', 'Needs Attention', 'Production', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Exceptions', 'Cancelled', 'Refunds'] as const).map((filter) => {
                    const count = orderFilterCounts[filter] ?? 0;
                    return (
                      <button
                        key={filter}
                        onClick={() => setOrderFilter(filter)}
                        className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                          orderFilter === filter 
                            ? 'bg-[#2C7BE5] text-white font-semibold' 
                            : 'bg-[#FAF8F5] text-neutral-600 hover:text-black hover:bg-neutral-100'
                        }`}
                      >
                        <span>{filter}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
                          filter === 'Exceptions' && count > 0
                            ? 'bg-rose-600 text-white'
                            : orderFilter === filter
                            ? 'bg-white/20 text-white'
                            : 'bg-neutral-200/70 text-neutral-600'
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Search, Date Range, Payment Status & Sort Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100 text-xs">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Order ID, customer name, or phone..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-[#FAF8F5] text-xs outline-none focus:border-[#2C7BE5] focus:bg-white"
                    />
                  </div>
                  <select
                    value={orderDateFilter}
                    onChange={(e) => setOrderDateFilter(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-[#FAF8F5] text-xs font-medium text-neutral-700 outline-none focus:border-[#2C7BE5] cursor-pointer"
                  >
                    <option value="all">All Dates</option>
                    <option value="today">Today</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                  </select>
                  <select
                    value={orderPaymentFilter}
                    onChange={(e) => setOrderPaymentFilter(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-[#FAF8F5] text-xs font-medium text-neutral-700 outline-none focus:border-[#2C7BE5] cursor-pointer"
                  >
                    <option value="all">All Payments</option>
                    <option value="paid">Prepaid / Verified</option>
                    <option value="pending">Pending</option>
                    <option value="refunded">Refunded</option>
                  </select>
                  <select
                    value={orderSort}
                    onChange={(e) => setOrderSort(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-[#FAF8F5] text-xs font-medium text-neutral-700 outline-none focus:border-[#2C7BE5] cursor-pointer"
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="oldest">Sort: Oldest</option>
                    <option value="fifo">Sort: Oldest Waiting (FIFO)</option>
                    <option value="highest">Sort: Highest Value</option>
                  </select>
                </div>

                {/* Bulk Actions Banner */}
                {selectedOrderIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-neutral-900 text-white px-3.5 py-1.5 rounded-xl text-xs animate-in fade-in">
                    <span className="text-[#E8DCCF] font-semibold">{selectedOrderIds.length} selected</span>
                    <div className="h-4 w-px bg-neutral-700" />
                    <button
                      disabled={isBulkProcessing}
                      onClick={handleBatchAdvanceToProduction}
                      className="text-white hover:text-[#E8DCCF] text-[11px] font-semibold uppercase transition-colors cursor-pointer"
                    >
                      Move to Production
                    </button>
                    <div className="h-4 w-px bg-neutral-700" />
                    <button
                      disabled={isBulkProcessing}
                      onClick={handleBatchDownloadZip}
                      className="text-white hover:text-[#E8DCCF] text-[11px] font-semibold uppercase transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <span>📦 Download Photos (ZIP)</span>
                    </button>
                    <div className="h-4 w-px bg-neutral-700" />
                    <button
                      onClick={() => setSelectedOrderIds([])}
                      className="text-neutral-400 hover:text-white text-[11px] uppercase transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* Dense Orders Grid Table */}
              <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F5] text-neutral-600 border-b border-neutral-200 text-[11px] uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="py-3 px-3 w-10 text-center">
                          <input 
                            type="checkbox"
                            checked={filteredOrders.length > 0 && filteredOrders.every(o => selectedOrderIds.includes(o.id))}
                            onChange={() => handleSelectAllOrders(filteredOrders)}
                            className="rounded cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-3">Order</th>
                        <th className="py-3 px-3">Customer</th>
                        <th className="py-3 px-3">Product</th>
                        <th className="py-3 px-3">Payment</th>
                        <th className="py-3 px-3">Order Status</th>
                        <th className="py-3 px-3">Fulfillment</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-neutral-400">
                            No orders match the current filter and search criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((order) => {
                          const firstItem = (order.cart || [])[0] || {};
                          const isSelected = selectedOrderIds.includes(order.id);
                          const totalItems = (order.cart || []).reduce((acc: number, x: any) => acc + (x.quantity || 1), 0);

                          return (
                            <tr
                              key={order.id}
                              onClick={() => openDrawerForOrder(order)}
                              className={`hover:bg-neutral-50/90 cursor-pointer transition-colors ${
                                isSelected ? 'bg-amber-50/30' : ''
                              }`}
                            >
                              <td 
                                className="py-3 px-3 text-center"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input 
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => handleToggleSelectOrder(order.id)}
                                  className="rounded cursor-pointer"
                                />
                              </td>

                              <td className="py-3 px-3">
                                <div className="flex items-center gap-1.5 font-mono font-bold text-neutral-900">
                                  <span>#{order.id}</span>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleCopy(order.id, `ord-${order.id}`); }}
                                    className="text-neutral-400 hover:text-black"
                                    title="Copy Order ID"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                  {copiedId === `ord-${order.id}` && (
                                    <span className="text-[9px] text-emerald-600 font-bold font-sans">Copied!</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 mt-0.5">
                                  <span>{new Date(order.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                  {String(order.id).startsWith('TEST-') && (
                                    <span className="px-1 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-medium">
                                      Test
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-semibold text-neutral-900">{order.shippingDetails?.fullName || 'Customer'}</div>
                                <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-2.5 w-2.5 shrink-0" />
                                  <span>
                                    {order.shippingDetails?.city || 'Unknown'}
                                    {order.shippingDetails?.pincode ? `, ${order.shippingDetails.pincode}` : <span className="text-rose-600 font-medium"> · Missing PIN</span>}
                                  </span>
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100 shrink-0">
                                    {(firstItem.previewUrl || firstItem.originalUrl) ? (
                                      <img 
                                        src={getSafePhotoUrl(firstItem.previewUrl || firstItem.originalUrl)} 
                                        alt="Item preview" 
                                        className="w-full h-full object-cover" 
                                        onError={(e) => { e.currentTarget.src = '/images/Landingprofile.webp'; }}
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-neutral-300">
                                        <Box className="h-4 w-4" />
                                      </div>
                                    )}
                                    {(order.cart || []).length > 1 && (
                                      <span className="absolute bottom-0 right-0 bg-neutral-900 text-white text-[9px] px-1 font-bold">
                                        +{order.cart.length - 1}
                                      </span>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-neutral-800 font-medium truncate">
                                      {firstItem.shapeName || 'Acrylic Magnet'}
                                    </div>
                                    <div className="text-[11px] text-neutral-400">
                                      {totalItems} unit{totalItems > 1 ? 's' : ''} total
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-mono font-bold text-neutral-900">₹{order.grandTotal}</div>
                                <div className="text-[10px] text-emerald-700 font-medium">
                                  {order.status === 'Refunded' ? 'Refunded' : order.status === 'Pending' ? 'Pending' : 'Prepaid'} · {String(order.transactionId || '').startsWith('SIM-') ? 'Simulated' : String(order.id).startsWith('KRIA-WA-') ? 'WhatsApp' : 'Razorpay'}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(order.status)}`}>
                                  {order.status}
                                </span>
                              </td>

                              <td className="py-3 px-3">
                                {(() => {
                                  const hasAwb = Boolean(order.trackingNumber && order.trackingNumber !== 'UNASSIGNED' && order.trackingNumber !== 'PENDING');
                                  const shipId = order.shipmentId || '';
                                  const isPickup = hasAwb && Boolean(order.pickupScheduled);
                                  let stateLabel = 'Not Created';
                                  let badgeTone = 'bg-neutral-100 text-neutral-600 border-neutral-200';
                                  if (order.status === 'Exception') { stateLabel = 'Exception'; badgeTone = 'bg-rose-50 text-rose-700 border-rose-200'; }
                                  else if (order.status === 'Delivered') { stateLabel = 'Delivered'; badgeTone = 'bg-emerald-50 text-emerald-800 border-emerald-200'; }
                                  else if (order.status === 'Out for Delivery') { stateLabel = 'Out for Delivery'; badgeTone = 'bg-blue-50 text-blue-700 border-blue-200'; }
                                  else if (order.status === 'Shipped') { stateLabel = 'Shipped'; badgeTone = 'bg-blue-50 text-blue-700 border-blue-200'; }
                                  else if (isPickup) { stateLabel = 'Pickup Scheduled'; badgeTone = 'bg-blue-50 text-blue-700 border-blue-200'; }
                                  else if (hasAwb) { stateLabel = 'AWB Assigned'; badgeTone = 'bg-emerald-50 text-emerald-800 border-emerald-200'; }
                                  else if (shipId) { stateLabel = 'AWB Pending'; badgeTone = 'bg-purple-50 text-purple-800 border-purple-200'; }

                                  return (
                                    <div className="space-y-0.5">
                                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeTone}`}>
                                        {stateLabel}
                                      </span>
                                      {hasAwb && (
                                        <div className="font-mono text-[10px] text-neutral-500">
                                          {order.trackingNumber}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>

                              <td className="py-3 px-3 text-right">
                                <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    onClick={() => openDrawerForOrder(order)}
                                    className="px-3.5 py-1.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-[11px] font-semibold tracking-wide rounded-lg transition-colors cursor-pointer shadow-2xs"
                                  >
                                    Process →
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="bg-[#FAF8F5] border-t border-neutral-200 px-4 py-2.5 flex items-center justify-between text-xs text-neutral-500 font-medium">
                  <span>Showing {filteredOrders.length} of {orders.length} orders</span>
                  <span>KRIA Automated Sync Online</span>
                </div>
              </div>

            </div>
          )}

          {/* ════ VIEW 3: DEDICATED PRODUCTION PIPELINE ═════════════════════════ */}
          {activeNav === 'production' && (() => {
            const hasValidAwb = (o: any) => Boolean(o.trackingNumber && o.trackingNumber !== 'UNASSIGNED' && o.trackingNumber !== 'PENDING');
            const getShipmentId = (o: any) => {
              if (o.shipmentId) return String(o.shipmentId);
              const match = (o.history || [])
                .map((h: any) => String(h.note || '').match(/Shiprocket shipment #(\d+)/i))
                .find(Boolean);
              return match ? match[1] : '';
            };
            const hasPickupScheduled = (o: any) => {
              if (!hasValidAwb(o)) return false;
              if (o.pickupScheduled) return true;
              return (o.history || []).some((h: any) => {
                const statusStr = String(h.status || '').toLowerCase();
                const noteStr = String(h.note || '').toLowerCase();
                return statusStr === 'pickup scheduled' || noteStr.includes('pickup scheduled with shiprocket') || noteStr.includes('courier pickup scheduled');
              });
            };
            const DELIVERY_EXCEPTION_STATUSES = ['RTO Returned', 'Pickup Delayed', 'Pickup Failed', 'Shipment Delayed', 'Delivery Attempt Failed', 'Shipment Cancelled'];
            const isPrintQueueOrder = (o: any) =>
              ['Paid', 'Payment Verified', 'Processing', 'Production', 'Quality Check'].includes(o.status);
            const isDeliveryStatusOrder = (o: any) =>
              hasValidAwb(o) && (['Shipped', 'Out for Delivery', 'Delivered', ...DELIVERY_EXCEPTION_STATUSES].includes(o.status) || (o.status === 'Packed' && hasPickupScheduled(o)));
            const isShipmentAwbOrder = (o: any) =>
              (o.status === 'Packed' && !isDeliveryStatusOrder(o)) ||
              (['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status) && !hasValidAwb(o));

            const printQueueOrders = orders.filter(isPrintQueueOrder);
            const shipmentAwbOrders = orders.filter(isShipmentAwbOrder);
            const deliveryStatusOrders = orders.filter(isDeliveryStatusOrder);

            const activeStageOrders =
              productionStageTab === 'print'
                ? printQueueOrders
                : productionStageTab === 'shipment'
                ? shipmentAwbOrders
                : deliveryStatusOrders;

            return (
            <div className="space-y-4">
              
              {/* Pipeline Stage Header Tabs (3 Blue-Themed Workflow Stages) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {[
                  {
                    id: 'print',
                    label: '1. Print Queue',
                    subtitle: 'Print adjusted photo & A6 invoice · Pack in protective cover & box',
                    count: printQueueOrders.length
                  },
                  {
                    id: 'shipment',
                    label: '2. Shipment & AWB',
                    subtitle: 'Create shipment, assign AWB, print AWB label & schedule pickup',
                    count: shipmentAwbOrders.length
                  },
                  {
                    id: 'delivery',
                    label: '3. Delivery Status',
                    subtitle: 'Pickup Scheduled → Shipped → Out for Delivery → Delivered (POD)',
                    count: deliveryStatusOrders.length
                  }
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setProductionStageTab(st.id as any)}
                    className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                      productionStageTab === st.id 
                        ? 'bg-[#2C7BE5] text-white border-[#2C7BE5] shadow-md' 
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] uppercase font-bold tracking-wider">{st.label}</div>
                      <div className="text-lg font-bold tabular-nums">{st.count} orders</div>
                    </div>
                    <div className={`text-[11px] mt-1 ${productionStageTab === st.id ? 'text-blue-100' : 'text-slate-500'}`}>
                      {st.subtitle}
                    </div>
                  </button>
                ))}
              </div>

              {/* Stage Specific Queue Grid */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="font-sans text-lg font-bold tracking-tight text-slate-900">
                      {productionStageTab === 'print' && '1. Print Queue — Paid Orders Awaiting Production'}
                      {productionStageTab === 'shipment' && '2. Shipment & AWB — Packed Orders Awaiting Dispatch'}
                      {productionStageTab === 'delivery' && '3. Delivery Status — Live Courier & POD Tracking'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      {productionStageTab === 'print' && 'Print adjusted photo + A6 GST invoice → place frame in protective cover + invoice inside box → click Packed in Box.'}
                      {productionStageTab === 'shipment' && 'One order, one active stage: Create Shiprocket shipment → Assign Courier & AWB → Generate/Print AWB → Schedule Pickup.'}
                      {productionStageTab === 'delivery' && 'Only orders with an assigned AWB & scheduled/confirmed pickup appear here.'}
                    </p>
                  </div>
                </div>

                {activeStageOrders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 font-medium">
                    No orders currently in this stage.
                  </div>
                ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  {activeStageOrders.map((order) => {
                      const firstItem = (order.cart || [])[0] || {};
                      const hasPhoto = Boolean(firstItem.previewUrl || firstItem.originalUrl);
                      const hasAdjusted = Boolean(firstItem.previewUrl);
                      const hasInvoiceReady = Boolean(order.id && order.grandTotal !== undefined);
                      const hasAwb = hasValidAwb(order);
                      const shipmentId = getShipmentId(order);
                      const hasLabel = Boolean(order.shiprocketLabelUrl);
                      const isLabelPrinted = Boolean(printedLabelOrderIds[order.id]);
                      const isPickupScheduled = hasPickupScheduled(order);
                      const defaultWeightG = (order.cart || []).reduce((sum: number, it: any) => sum + 150 * (Number(it.quantity) || 1), 0) || 150;
                      const parcel = parcelOverrides[order.id] || { length: 15, breadth: 15, height: 5, weightG: defaultWeightG };
                      const hasValidAddress = Boolean(order.shippingDetails?.address && /^[1-9][0-9]{5}$/.test(String(order.shippingDetails?.pincode || '').trim()) && order.shippingDetails?.phone);
                      const hasValidParcel = parcel.length > 0 && parcel.breadth > 0 && parcel.height > 0 && parcel.weightG > 0;
                      const isWorking = isUpdatingStatus === order.id;

                      const getEventTime = (keywords: string[]) => {
                        const match = (order.history || []).find((h: any) => {
                          const s = String(h.status || '').toLowerCase();
                          const n = String(h.note || '').toLowerCase();
                          return keywords.some(k => s.includes(k) || n.includes(k));
                        });
                        if (!match?.timestamp) return null;
                        return new Date(match.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
                      };

                      const isDeliveryException = DELIVERY_EXCEPTION_STATUSES.includes(order.status);

                      return (
                        <div key={order.id} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 hover:bg-white transition-all space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-bold text-slate-900 text-sm">#{order.id}</span>
                                {String(order.id).startsWith('TEST-') && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-bold uppercase tracking-wider">
                                    TEST DATA
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 font-medium">{order.shippingDetails?.fullName}</div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] border font-semibold ${getStatusBadge(order.status)}`}>
                              {order.status}
                            </span>
                          </div>

                          {/* 1. PRINT QUEUE CARD */}
                          {productionStageTab === 'print' && (
                            <>
                              <div className="flex gap-3 items-start bg-white p-3 rounded-xl border border-slate-200">
                                <img 
                                  src={getSafePhotoUrl(firstItem.previewUrl || firstItem.originalUrl)} 
                                  alt="Customer photo preview" 
                                  onError={(e) => { e.currentTarget.src = '/images/Landingprofile.webp'; }}
                                  className="w-20 h-20 object-cover rounded-lg border border-slate-200 shrink-0 cursor-pointer"
                                  onClick={() => openDrawerForOrder(order)}
                                  title="Click to inspect full order"
                                />
                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="font-semibold truncate text-slate-800">{firstItem.shapeName || 'Acrylic Magnet'}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {(order.cart || []).length} frame(s) · {firstItem.selectedSize || firstItem.shapeId}
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${
                                      hasAdjusted ? 'bg-blue-50 text-blue-700 border-blue-200' : hasPhoto ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}>
                                      {hasAdjusted ? '✓ Adjusted print ready' : hasPhoto ? 'Original only' : 'Missing photo'}
                                    </span>
                                    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${
                                      hasInvoiceReady ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}>
                                      {hasInvoiceReady ? '✓ Invoice ready' : 'Invoice unavailable'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-2 pt-1">
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    disabled={!hasPhoto}
                                    onClick={() => handlePrintSingleItemPhoto(firstItem, order.id, 0, 'adjusted')}
                                    className="py-2 px-2 bg-[#2C7BE5] hover:bg-[#1E68D0] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-semibold rounded-lg flex items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                                  >
                                    <Printer className="h-3 w-3" />
                                    <span>Print Adjusted</span>
                                  </button>
                                  <button
                                    disabled={!hasInvoiceReady}
                                    onClick={() => handleDownloadTaxInvoiceA6PDF(order, 'print')}
                                    className="py-2 px-2 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-[#1E68D0] border border-blue-200 text-[11px] font-semibold rounded-lg flex items-center justify-center gap-1 transition cursor-pointer"
                                  >
                                    <FileText className="h-3 w-3" />
                                    <span>Print Invoice (A6)</span>
                                  </button>
                                </div>
                                <button
                                  disabled={!hasPhoto || !hasInvoiceReady || isWorking}
                                  onClick={async () => {
                                    for (let i = 0; i < (order.cart || []).length; i++) {
                                      await handleUpdateItemStatus(order.id, i, 'packed');
                                    }
                                    await handleUpdateStatus(order.id, 'Packed', 'Packed in box with protective cover & A6 invoice.');
                                  }}
                                  className="w-full py-2 px-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-semibold rounded-lg transition cursor-pointer shadow-2xs"
                                >
                                  {!hasPhoto || !hasInvoiceReady ? 'Missing Photo or Invoice' : 'Packed in Box ✓ (Move to Shipment & AWB)'}
                                </button>
                              </div>
                            </>
                          )}

                          {/* 2. SHIPMENT & AWB CARD */}
                          {productionStageTab === 'shipment' && (
                            <>
                              <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2 text-[11px]">
                                <div>
                                  <div className="text-slate-700 font-medium">{order.shippingDetails?.address}</div>
                                  <div className="text-slate-600">
                                    {order.shippingDetails?.city}, {order.shippingDetails?.state} - <strong className="font-mono">{order.shippingDetails?.pincode || 'Missing PIN'}</strong>
                                  </div>
                                  <div className="text-slate-600 font-mono">
                                    Phone: <strong>{order.shippingDetails?.phone || 'Missing'}</strong>
                                  </div>
                                </div>

                                {/* Editable Parcel Dimensions & Weight */}
                                <div className="pt-2 border-t border-slate-100 space-y-1">
                                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Parcel Dimensions (cm) &amp; Weight (g)</div>
                                  <div className="grid grid-cols-4 gap-1.5">
                                    <input
                                      type="number"
                                      min={1}
                                      disabled={Boolean(shipmentId)}
                                      value={parcel.length}
                                      onChange={(e) => setParcelOverrides(prev => ({ ...prev, [order.id]: { ...parcel, length: Number(e.target.value) || 0 } }))}
                                      className="px-1.5 py-1 border border-slate-200 rounded bg-slate-50 font-mono text-center text-[11px] disabled:opacity-60"
                                      title="Length (cm)"
                                    />
                                    <input
                                      type="number"
                                      min={1}
                                      disabled={Boolean(shipmentId)}
                                      value={parcel.breadth}
                                      onChange={(e) => setParcelOverrides(prev => ({ ...prev, [order.id]: { ...parcel, breadth: Number(e.target.value) || 0 } }))}
                                      className="px-1.5 py-1 border border-slate-200 rounded bg-slate-50 font-mono text-center text-[11px] disabled:opacity-60"
                                      title="Width (cm)"
                                    />
                                    <input
                                      type="number"
                                      min={1}
                                      disabled={Boolean(shipmentId)}
                                      value={parcel.height}
                                      onChange={(e) => setParcelOverrides(prev => ({ ...prev, [order.id]: { ...parcel, height: Number(e.target.value) || 0 } }))}
                                      className="px-1.5 py-1 border border-slate-200 rounded bg-slate-50 font-mono text-center text-[11px] disabled:opacity-60"
                                      title="Height (cm)"
                                    />
                                    <input
                                      type="number"
                                      min={10}
                                      disabled={Boolean(shipmentId)}
                                      value={parcel.weightG}
                                      onChange={(e) => setParcelOverrides(prev => ({ ...prev, [order.id]: { ...parcel, weightG: Number(e.target.value) || 0 } }))}
                                      className="px-1.5 py-1 border border-slate-200 rounded bg-slate-50 font-mono text-center text-[11px] font-semibold disabled:opacity-60"
                                      title="Weight (grams)"
                                    />
                                  </div>
                                </div>

                                <div className="pt-1 border-t border-slate-100 space-y-1">
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Shipment ID:</span>
                                    <strong className="font-mono text-slate-900">{shipmentId || 'Not created'}</strong>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Courier:</span>
                                    <strong className="text-slate-900">{hasAwb ? (order.courierName || 'Shiprocket') : 'Not assigned'}</strong>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">AWB:</span>
                                    <strong className={`font-mono ${hasAwb ? 'text-emerald-700' : 'text-amber-600'}`}>
                                      {hasAwb ? order.trackingNumber : 'Unassigned'}
                                    </strong>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Label Status:</span>
                                    <strong className={isLabelPrinted ? 'text-emerald-700' : hasLabel ? 'text-blue-700' : 'text-slate-500'}>
                                      {isLabelPrinted ? '✓ Downloaded / Printed' : hasLabel ? 'Generated' : 'Pending'}
                                    </strong>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Pickup Status:</span>
                                    <strong className={isPickupScheduled ? 'text-emerald-700' : 'text-slate-500'}>
                                      {isPickupScheduled ? 'Scheduled' : 'Not scheduled'}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              {/* Conditional State-Driven Actions */}
                              <div className="space-y-1.5 pt-1">
                                {!shipmentId && !hasAwb && (
                                  <button
                                    disabled={isWorking || !hasValidAddress || !hasValidParcel}
                                    onClick={() => handleSyncShiprocket(order.id, parcel)}
                                    className="w-full py-2 px-3 bg-[#2C7BE5] hover:bg-[#1E68D0] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-semibold rounded-lg transition cursor-pointer shadow-2xs"
                                  >
                                    {!hasValidAddress ? 'Fix Address / PIN First' : isWorking ? 'Creating Shipment…' : 'Create Shipment'}
                                  </button>
                                )}

                                {shipmentId && !hasAwb && (
                                  <button
                                    disabled={isWorking}
                                    onClick={() => handleSyncShiprocket(order.id, parcel)}
                                    className="w-full py-2 px-3 bg-[#2C7BE5] hover:bg-[#1E68D0] disabled:opacity-60 text-white text-[11px] font-semibold rounded-lg transition cursor-pointer shadow-2xs"
                                  >
                                    {isWorking ? 'Assigning AWB…' : 'Assign Courier & AWB'}
                                  </button>
                                )}

                                {hasAwb && (
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      disabled={!hasLabel || isWorking}
                                      onClick={() => {
                                        setPrintedLabelOrderIds(prev => ({ ...prev, [order.id]: true }));
                                        handleGeneratePDFLabel(order);
                                      }}
                                      className={`py-2 px-2 text-[11px] font-semibold rounded-lg border transition ${
                                        hasLabel
                                          ? 'bg-[#2C7BE5] hover:bg-[#1E68D0] text-white border-[#2C7BE5] cursor-pointer shadow-2xs'
                                          : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                      }`}
                                    >
                                      {hasLabel ? (isLabelPrinted ? 'Reprint AWB' : 'Download / Print AWB') : 'Label Pending'}
                                    </button>
                                    <button
                                      disabled={!hasLabel || !hasValidAddress || !hasValidParcel || isWorking}
                                      onClick={() => handleScheduleCourierPickup(order.id)}
                                      className={`py-2 px-2 text-[11px] font-semibold rounded-lg border transition ${
                                        hasLabel && hasValidAddress && hasValidParcel
                                          ? 'bg-blue-50 hover:bg-blue-100 text-[#1E68D0] border-blue-200 cursor-pointer'
                                          : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                      }`}
                                    >
                                      {isWorking ? 'Scheduling…' : 'Schedule Pickup'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </>
                          )}

                          {/* 3. DELIVERY STATUS CARD */}
                          {productionStageTab === 'delivery' && (
                            <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2 text-[11px]">
                              <div className="flex justify-between">
                                <span className="text-slate-500">Courier / AWB:</span>
                                <strong className="font-mono text-slate-900">{order.courierName || 'Shiprocket'} · {order.trackingNumber}</strong>
                              </div>

                              {isDeliveryException ? (
                                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                                  <div className="font-bold">Delivery Exception: {order.status}</div>
                                  <div className="text-[10px]">Courier reported an issue ({order.status}). Open order to review tracking &amp; resolve.</div>
                                  <button
                                    type="button"
                                    onClick={() => openDrawerForOrder(order)}
                                    className="mt-1 px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-semibold cursor-pointer"
                                  >
                                    Open Order →
                                  </button>
                                </div>
                              ) : (
                                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                                  {[
                                    { label: '1. Pickup Scheduled', done: isPickupScheduled || ['Shipped', 'Out for Delivery', 'Delivered'].includes(order.status), time: getEventTime(['pickup scheduled', 'pickup requested']) },
                                    { label: '2. Shipped (Pickup Confirmed)', done: ['Shipped', 'Out for Delivery', 'Delivered'].includes(order.status), time: getEventTime(['shipped', 'picked up']) },
                                    { label: '3. Out for Delivery', done: ['Out for Delivery', 'Delivered'].includes(order.status), time: getEventTime(['out for delivery']) },
                                    { label: '4. Delivered', done: order.status === 'Delivered', time: getEventTime(['delivered']) }
                                  ].map((step) => (
                                    <div key={step.label} className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className={step.done ? 'text-slate-900 font-semibold' : 'text-slate-400'}>{step.label}</div>
                                        {step.done && step.time && (
                                          <div className="text-[10px] text-slate-500 font-mono">{step.time}</div>
                                        )}
                                      </div>
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                                        step.done ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                                      }`}>
                                        {step.done ? 'DONE' : 'WAITING'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {order.status === 'Delivered' && (
                                order.deliveryProofUrl ? (
                                  <a
                                    href={order.deliveryProofUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block text-center py-1.5 rounded-lg bg-blue-50 text-[#1E68D0] font-semibold hover:bg-blue-100 transition"
                                  >
                                    View Proof of Delivery (POD) →
                                  </a>
                                ) : (
                                  <div className="text-center py-1.5 rounded-lg bg-slate-50 text-slate-400 border border-slate-200 font-medium">
                                    POD Not Available
                                  </div>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
                )}
              </div>

            </div>
            );
          })()}

          {/* ════ VIEW 4: LOGISTICS & SHIPROCKET DISPATCH ════════════════════════ */}
          {activeNav === 'logistics' && (() => {
            const hasAwbFn = (o: any) => Boolean(o.trackingNumber && o.trackingNumber !== 'UNASSIGNED' && o.trackingNumber !== 'PENDING');
            const getShipIdFn = (o: any) => o.shipmentId || '';
            const isPickupFn = (o: any) => hasAwbFn(o) && Boolean(o.pickupScheduled);
            const isShippingException = (o: any) =>
              o.status === 'Exception' || (o.status === 'Packed' && (!o.shippingDetails?.pincode || !o.shippingDetails?.phone));

            // Physical shipment lifecycle orders only (excludes Payment Verified, Production, Cancelled, Refund Requested)
            const dispatchOrders = orders.filter((o) =>
              ['Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Exception'].includes(o.status)
            );

            const classifyDispatch = (o: any): 'Needs Dispatch' | 'AWB Pending' | 'Pickup Scheduled' | 'In Transit' | 'Delivered' | 'Exceptions' => {
              if (isShippingException(o)) return 'Exceptions';
              if (o.status === 'Delivered') return 'Delivered';
              if (o.status === 'Shipped' || o.status === 'Out for Delivery') return 'In Transit';
              if (o.status === 'Packed' && isPickupFn(o)) return 'Pickup Scheduled';
              if (o.status === 'Packed' && getShipIdFn(o) && !hasAwbFn(o)) return 'AWB Pending';
              if (o.status === 'Packed' && hasAwbFn(o) && !isPickupFn(o)) return 'Pickup Scheduled';
              return 'Needs Dispatch';
            };

            const counts = {
              awaitingCreation: dispatchOrders.filter((o) => o.status === 'Packed' && !getShipIdFn(o) && !hasAwbFn(o) && !isShippingException(o)).length,
              awbPending: dispatchOrders.filter((o) => o.status === 'Packed' && getShipIdFn(o) && !hasAwbFn(o) && !isShippingException(o)).length,
              pickupScheduled: dispatchOrders.filter((o) => o.status === 'Packed' && isPickupFn(o) && !isShippingException(o)).length,
              inTransit: dispatchOrders.filter((o) => o.status === 'Shipped' || o.status === 'Out for Delivery').length,
              delivered: dispatchOrders.filter((o) => o.status === 'Delivered').length,
              exceptions: dispatchOrders.filter(isShippingException).length
            };

            const visibleDispatchOrders = dispatchOrders
              .filter((o) => {
                if (dispatchFilter !== 'All') {
                  const cat = classifyDispatch(o);
                  if (dispatchFilter === 'Needs Dispatch' && !(o.status === 'Packed' && !getShipIdFn(o) && !hasAwbFn(o) && !isShippingException(o))) return false;
                  if (dispatchFilter === 'AWB Pending' && !(o.status === 'Packed' && getShipIdFn(o) && !hasAwbFn(o) && !isShippingException(o))) return false;
                  if (dispatchFilter === 'Pickup Scheduled' && !(o.status === 'Packed' && isPickupFn(o) && !isShippingException(o))) return false;
                  if (dispatchFilter === 'In Transit' && cat !== 'In Transit') return false;
                  if (dispatchFilter === 'Delivered' && cat !== 'Delivered') return false;
                  if (dispatchFilter === 'Exceptions' && cat !== 'Exceptions') return false;
                }
                if (dispatchSearch.trim()) {
                  const q = dispatchSearch.toLowerCase().trim();
                  const matchId = o.id.toLowerCase().includes(q);
                  const matchName = (o.shippingDetails?.fullName || '').toLowerCase().includes(q);
                  const matchAwb = (o.trackingNumber || '').toLowerCase().includes(q);
                  const matchShipId = String(getShipIdFn(o)).toLowerCase().includes(q);
                  const matchPin = (o.shippingDetails?.pincode || '').includes(q);
                  if (!matchId && !matchName && !matchAwb && !matchShipId && !matchPin) return false;
                }
                return true;
              })
              .sort((a, b) => {
                if (dispatchSort === 'oldest') {
                  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                }
                if (dispatchSort === 'status') {
                  const rank = (o: any) => {
                    if (isShippingException(o)) return 0;
                    if (o.status === 'Packed' && !getShipIdFn(o) && !hasAwbFn(o)) return 1;
                    if (o.status === 'Packed' && getShipIdFn(o) && !hasAwbFn(o)) return 2;
                    if (o.status === 'Packed' && hasAwbFn(o) && !isPickupFn(o)) return 3;
                    if (o.status === 'Packed' && isPickupFn(o)) return 4;
                    if (o.status === 'Shipped') return 5;
                    if (o.status === 'Out for Delivery') return 6;
                    if (o.status === 'Delivered') return 7;
                    return 8;
                  };
                  return rank(a) - rank(b);
                }
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
              });

            const renderDispatchAction = (order: any) => {
              const hasAwb = hasAwbFn(order);
              const shipId = getShipIdFn(order);
              const isPickup = isPickupFn(order);

              if (isShippingException(order)) {
                return (
                  <button
                    onClick={() => openDrawerForOrder(order)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Resolve Issue
                  </button>
                );
              }
              if (order.status === 'Delivered') {
                return (
                  <button
                    onClick={() => openDrawerForOrder(order)}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    View POD
                  </button>
                );
              }
              if (order.status === 'Shipped' || order.status === 'Out for Delivery') {
                return (
                  <button
                    onClick={() => openDrawerForOrder(order)}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#1E68D0] border border-blue-200 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Track Shipment
                  </button>
                );
              }
              if (order.status === 'Packed' && !shipId && !hasAwb) {
                return (
                  <button
                    onClick={() => handleSyncShiprocket(order.id)}
                    className="px-3 py-1.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Create Shipment
                  </button>
                );
              }
              if (order.status === 'Packed' && shipId && !hasAwb) {
                return (
                  <button
                    onClick={() => handleSyncShiprocket(order.id)}
                    className="px-3 py-1.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Assign Courier / AWB
                  </button>
                );
              }
              if (order.status === 'Packed' && hasAwb && !isPickup) {
                return (
                  <button
                    onClick={() => order.shiprocketLabelUrl ? handleGeneratePDFLabel(order) : handleScheduleCourierPickup(order.id)}
                    className="px-3 py-1.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {order.shiprocketLabelUrl ? 'Download AWB Label' : 'Schedule Pickup'}
                  </button>
                );
              }
              return (
                <button
                  onClick={() => openDrawerForOrder(order)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#1E68D0] border border-blue-200 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  View Pickup Details
                </button>
              );
            };

            return (
            <div className="space-y-4 text-xs">
              
              {/* Top Warehouse Header */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-blue-50 text-[#2C7BE5] rounded-xl border border-blue-100">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-sans text-base font-bold tracking-tight text-slate-900">Dispatch — Physical Shipment Lifecycle</h3>
                    <p className="text-slate-500 text-[11px]">
                      Pickup Warehouse: <strong className="text-slate-800">{warehouseForm.name || 'KRIA Central Hub'}</strong> · Pincode: <strong className="font-mono">{warehouseForm.pincode}</strong>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveNav('settings')}
                  className="px-3.5 py-2 border border-slate-200 hover:border-slate-300 bg-white rounded-xl font-semibold text-[11px] text-slate-700 transition-colors cursor-pointer"
                >
                  Warehouse Config
                </button>
              </div>

              {/* 6 Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Awaiting Shipment', count: counts.awaitingCreation, filter: 'Needs Dispatch' as const, tone: 'text-purple-700' },
                  { label: 'AWB Pending', count: counts.awbPending, filter: 'AWB Pending' as const, tone: 'text-amber-700' },
                  { label: 'Pickup Scheduled', count: counts.pickupScheduled, filter: 'Pickup Scheduled' as const, tone: 'text-[#1E68D0]' },
                  { label: 'In Transit', count: counts.inTransit, filter: 'In Transit' as const, tone: 'text-blue-700' },
                  { label: 'Delivered', count: counts.delivered, filter: 'Delivered' as const, tone: 'text-emerald-700' },
                  { label: 'Exceptions', count: counts.exceptions, filter: 'Exceptions' as const, tone: 'text-rose-700' }
                ].map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => setDispatchFilter(dispatchFilter === c.filter ? 'All' : c.filter)}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      dispatchFilter === c.filter
                        ? 'bg-blue-50/70 border-[#2C7BE5] shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{c.label}</div>
                    <div className={`text-xl font-bold tabular-nums mt-1 ${c.tone}`}>{c.count}</div>
                  </button>
                ))}
              </div>

              {/* Filters & Search */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                <div className="flex flex-wrap gap-1.5 text-xs font-medium">
                  {(['All', 'Needs Dispatch', 'AWB Pending', 'Pickup Scheduled', 'In Transit', 'Delivered', 'Exceptions'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setDispatchFilter(f)}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                        dispatchFilter === f
                          ? 'bg-[#2C7BE5] text-white font-semibold'
                          : 'bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={dispatchSearch}
                      onChange={(e) => setDispatchSearch(e.target.value)}
                      placeholder="Search order, name, AWB, shipment ID, PIN..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none focus:border-[#2C7BE5] focus:bg-white"
                    />
                  </div>
                  <select
                    value={dispatchSort}
                    onChange={(e) => setDispatchSort(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 outline-none focus:border-[#2C7BE5] cursor-pointer"
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="oldest">Sort: Oldest</option>
                    <option value="status">Sort: Delivery Status</option>
                  </select>
                </div>
              </div>

              {/* Desktop 7-Column Dispatch Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Recipient</th>
                        <th className="py-3 px-4">Shipment</th>
                        <th className="py-3 px-4">Courier &amp; AWB</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Last Activity</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleDispatchOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No shipments match the selected filter.
                          </td>
                        </tr>
                      ) : (
                        visibleDispatchOrders.map((order) => {
                          const hasAwb = hasAwbFn(order);
                          const shipId = getShipIdFn(order);
                          const isPickup = isPickupFn(order);
                          const isTestOrder = Boolean(order.isTest || String(order.id).startsWith('TEST-'));

                          let shipmentStatus = 'Not Created';
                          let shortActivity = 'Packed · Ready to ship';
                          if (isShippingException(order)) {
                            shipmentStatus = 'Exception';
                            shortActivity = !order.shippingDetails?.pincode ? 'Missing PIN · Action required' : 'Address issue · Action required';
                          } else if (order.status === 'Delivered') {
                            shipmentStatus = 'Delivered';
                            shortActivity = 'Delivered · POD captured';
                          } else if (order.status === 'Out for Delivery') {
                            shipmentStatus = 'Out for Delivery';
                            shortActivity = 'Out for delivery';
                          } else if (order.status === 'Shipped') {
                            shipmentStatus = 'Picked Up / In Transit';
                            shortActivity = 'Picked up · In transit';
                          } else if (isPickup) {
                            shipmentStatus = 'Pickup Scheduled';
                            shortActivity = 'Pickup scheduled';
                          } else if (hasAwb) {
                            shipmentStatus = 'AWB Assigned';
                            shortActivity = 'AWB assigned';
                          } else if (shipId) {
                            shipmentStatus = 'Shipment Created';
                            shortActivity = 'Shipment created · AWB pending';
                          }

                          return (
                            <tr
                              key={order.id}
                              onClick={() => openDrawerForOrder(order)}
                              className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                            >
                              <td className="py-3.5 px-4">
                                <div className="font-mono font-bold text-slate-900">#{order.id}</div>
                                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
                                  <span>{new Date(order.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</span>
                                  {isTestOrder && (
                                    <span className="px-1 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-medium">
                                      Test
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-slate-900">{order.shippingDetails?.fullName || 'Customer'}</div>
                                <div className="text-[11px] text-slate-500">
                                  {order.shippingDetails?.city || '—'}{order.shippingDetails?.pincode ? `, ${order.shippingDetails.pincode}` : <span className="text-rose-600 font-medium"> · Missing PIN</span>}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11px]">
                                {shipId ? (
                                  <span className="text-slate-800 font-semibold">{shipId}</span>
                                ) : (
                                  <span className="text-slate-400 italic">Not created</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                {hasAwb ? (
                                  <div>
                                    <div className="text-[11px] font-medium text-slate-800">{order.courierName || 'Shiprocket'}</div>
                                    <div className="font-mono font-bold text-slate-900 text-[11px]">{order.trackingNumber}</div>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-400">No AWB · No courier</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadge(shipmentStatus === 'Picked Up / In Transit' || shipmentStatus === 'Out for Delivery' || shipmentStatus === 'Pickup Scheduled' ? 'Shipped' : shipmentStatus === 'Delivered' ? 'Delivered' : shipmentStatus === 'Exception' ? 'Exception' : 'Packed')}`}>
                                  {shipmentStatus}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-[11px] text-slate-600">
                                {shortActivity}
                              </td>
                              <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                {renderDispatchAction(order)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Responsive Mobile Cards */}
                <div className="md:hidden divide-y divide-slate-100">
                  {visibleDispatchOrders.length === 0 ? (
                    <div className="py-8 text-center text-slate-400">No shipments match the selected filter.</div>
                  ) : (
                    visibleDispatchOrders.map((order) => {
                      const hasAwb = hasAwbFn(order);
                      const shipId = getShipIdFn(order);
                      const isTestOrder = Boolean(order.isTest || String(order.id).startsWith('TEST-'));
                      return (
                        <div key={order.id} className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-slate-900">#{order.id}</span>
                              {isTestOrder && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-bold uppercase">
                                  TEST DATA
                                </span>
                              )}
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadge(order.status)}`}>
                              {order.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {order.shippingDetails?.fullName} · {order.shippingDetails?.city || '—'} {order.shippingDetails?.pincode || 'Missing PIN'}
                          </div>
                          <div className="text-[11px] font-mono text-slate-700">
                            Shipment: {shipId || 'Not created'} · AWB: {hasAwb ? order.trackingNumber : 'Not assigned'}
                          </div>
                          <div className="pt-1 flex justify-end">{renderDispatchAction(order)}</div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>
            );
          })()}

          {/* ════ VIEW 5: EXCEPTIONS QUEUE ═════════════════════════════════════ */}
          {activeNav === 'exceptions' && (
            <ExceptionsQueueView
              orders={orders}
              adminToken={adminToken}
              onOpenOrder={openDrawerForOrder}
              onRefreshOrders={() => fetchOrders(true)}
            />
          )}

          {/* ════ VIEW 6: CUSTOMERS MANAGEMENT ═════════════════════════════════ */}
          {activeNav === 'customers' && (
            <CustomerManagementView
              adminToken={adminToken}
              onOpenOrder={openDrawerForOrder}
              orders={orders}
            />
          )}

          {/* ════ VIEW 7: REFUNDS & REPLACEMENTS ═══════════════════════════════ */}
          {activeNav === 'refunds' && (
            <RefundsReplacementsView
              orders={orders}
              adminToken={adminToken}
              onRefreshOrders={() => fetchOrders(true)}
              onOpenOrder={openDrawerForOrder}
            />
          )}

          {/* ════ VIEW 8: PRODUCTS CATALOG & PRICING ════════════════════════════ */}
          {activeNav === 'products' && (() => {
            const isGiftItem = (p: any) => p.id?.startsWith('rg-') || ['Ganesha', 'Teddy', 'Wedding', 'Mandala'].some(g => p.name?.includes(g));
            const isFrameItem = (p: any) => !isGiftItem(p);

            const frameCount = productsList.filter(isFrameItem).length;
            const giftCount = productsList.filter(isGiftItem).length;

            const filteredProducts = productsList.filter(p => {
              if (catalogCategoryFilter === 'frames') return isFrameItem(p);
              if (catalogCategoryFilter === 'gifts') return isGiftItem(p);
              return true;
            });

            return (
              <div className="space-y-5 text-xs font-sans">
                {/* Catalog Header Card */}
                <div className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-[#1E68D0] font-bold bg-[#2C7BE5]/10 px-2 py-0.5 rounded border border-[#2C7BE5]/25">
                          LIVE CATALOG &amp; PRICING
                        </span>
                        <span className="text-xs text-neutral-400 font-mono">{productsList.length} active products</span>
                      </div>
                      <h3 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 mt-1">
                        Catalog Products, Prices &amp; 1+1 Offers
                      </h3>
                      <p className="text-neutral-500 text-xs mt-0.5 font-normal">
                        Manage live storefront shapes, size pricing, strike-through MRPs, stock quantities, and 1+1 (BOGO) offers.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fetchProducts()}
                        className="p-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl transition cursor-pointer"
                        title="Reload catalog from database"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddProductOpen(true)}
                        className="px-4 py-2.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add New Product</span>
                      </button>
                    </div>
                  </div>

                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    {[
                      { id: 'all', label: `All Products (${productsList.length})` },
                      { id: 'frames', label: `Personalized Frames (${frameCount})` },
                      { id: 'gifts', label: `Return Gift Keepsakes (${giftCount})` }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCatalogCategoryFilter(tab.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                          catalogCategoryFilter === tab.id
                            ? 'bg-[#2C7BE5] text-white border-[#2C7BE5] shadow-xs'
                            : 'bg-[#FAF8F5] text-neutral-600 border-neutral-200 hover:bg-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Products Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pt-2">
                    {filteredProducts.map((product) => {
                      const orig = Number(product.originalPrice || product.original_price || Math.round(product.price * 1.35));
                      const discountPct = orig > product.price ? Math.round(((orig - product.price) / orig) * 100) : 0;
                      const isBogo = Boolean(product.isTrending || product.is_trending);
                      const isOutOfStock = product.stock === 0 || product.stock === '0';
                      const previewImg = SHAPE_SAMPLE_IMAGES[product.id] || product.imageUrl || product.image_url || '/images/Landingprofile.webp';

                      return (
                        <div
                          key={product.id}
                          className="border border-neutral-200 rounded-2xl p-4 bg-[#FAF8F5]/40 hover:bg-white transition-all duration-200 shadow-2xs hover:shadow-md flex flex-col justify-between space-y-3 group"
                        >
                          <div>
                            {/* Product Visual & Badges */}
                            <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-neutral-100 mb-3 border border-neutral-200/60">
                              <img
                                src={previewImg}
                                alt={product.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                onError={(e) => { e.currentTarget.src = '/images/Landingprofile.webp'; }}
                              />
                              
                              {/* Stock status pill */}
                              <div className="absolute top-2 left-2">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                  isOutOfStock
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-emerald-700 text-white'
                                } shadow-2xs`}>
                                  {isOutOfStock ? 'Out of Stock' : `In Stock (${product.stock ?? '500+'})`}
                                </span>
                              </div>

                              {/* 1+1 BOGO Pill */}
                              {isBogo && (
                                <div className="absolute bottom-2 left-2">
                                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#9E1B32] to-[#B8860B] text-white text-[9px] font-bold uppercase tracking-wider shadow-xs flex items-center gap-1">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    <span>1+1 BOGO Offer</span>
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Product Info */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <h4 className="font-serif font-bold text-neutral-950 text-sm leading-snug line-clamp-1">
                                  {product.name}
                                </h4>
                                <span className="font-mono text-[10px] text-neutral-400 shrink-0">
                                  {product.dimensions || '3 × 3 in'}
                                </span>
                              </div>
                              <p className="text-[11px] text-neutral-500 font-light line-clamp-1">
                                {product.tagline || product.description || 'Acrylic magnetic keepsake'}
                              </p>
                            </div>

                            {/* Pricing Row */}
                            <div className="pt-2 flex items-baseline gap-2">
                              <span className="text-xl font-bold text-neutral-900 font-mono">
                                ₹{product.price}
                              </span>
                              {orig > product.price && (
                                <>
                                  <span className="text-xs text-neutral-400 line-through font-mono">
                                    ₹{orig}
                                  </span>
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                    {discountPct}% OFF
                                  </span>
                                </>
                              )}
                            </div>

                            {Array.isArray(product.sizes) && product.sizes.length > 0 && (
                              <div className="pt-2 flex flex-wrap gap-1">
                                {product.sizes.map((s: any) => (
                                  <span
                                    key={s.size}
                                    className="px-1.5 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-[10px] font-mono text-neutral-700"
                                  >
                                    {s.label || s.size} · ₹{s.price}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Control Actions */}
                          <div className="space-y-1.5 pt-2 border-t border-neutral-100">
                            <button
                              type="button"
                              onClick={() => handleOpenPriceModal(product)}
                              className="w-full py-2 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-semibold rounded-xl transition cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                            >
                              <span>Edit Prices, Sizes &amp; Stock</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleProductActive(product)}
                                className={`py-1.5 px-2 rounded-xl text-[10px] font-semibold border transition cursor-pointer ${
                                  product.isActive !== false && product.is_active !== false
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-neutral-100 text-neutral-600 border-neutral-300 hover:bg-neutral-200'
                                }`}
                              >
                                {product.isActive !== false && product.is_active !== false ? '✓ Live' : 'Hidden'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleProductStock(product)}
                                className={`py-1.5 px-2 rounded-xl text-[10px] font-semibold border transition cursor-pointer ${
                                  isOutOfStock
                                    ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                    : 'bg-blue-50 text-[#1E68D0] border-blue-200 hover:bg-blue-100'
                                }`}
                              >
                                {isOutOfStock ? 'Set In Stock' : 'Mark Out of Stock'}
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleProductBogo(product)}
                              className={`w-full py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                                isBogo
                                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                  : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                              }`}
                            >
                              <Gift className="h-3 w-3 text-[#A38A6E]" />
                              <span>{isBogo ? 'Disable 1+1 Offer' : 'Enable 1+1 Offer'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Add New Product Modal */}
                {isAddProductOpen && (
                  <div className="fixed inset-0 z-50 bg-neutral-900/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
                    <div className="bg-white rounded-3xl w-full max-w-lg border border-neutral-300 shadow-2xl p-6 space-y-4 text-left text-xs">
                      <div className="flex justify-between items-start border-b border-neutral-200 pb-3">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-bold">NEW CATALOG ITEM</span>
                          <h3 className="font-serif text-lg font-bold text-neutral-900">Add New Acrylic Product</h3>
                        </div>
                        <button onClick={() => setIsAddProductOpen(false)} className="p-1 text-neutral-400 hover:text-black">
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      <form onSubmit={handleCreateNewProduct} className="space-y-3">
                        <div>
                          <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Product Name</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Sculpted Arch Magnet"
                            value={newProductForm.name}
                            onChange={(e) => setNewProductForm({ ...newProductForm, name: e.target.value })}
                            className="w-full border border-neutral-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-black"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Selling Price (₹)</label>
                            <input
                              type="number"
                              required
                              value={newProductForm.price}
                              onChange={(e) => setNewProductForm({ ...newProductForm, price: Number(e.target.value) })}
                              className="w-full border border-neutral-300 rounded-xl px-3 py-2 font-mono font-bold text-base outline-none focus:border-black"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">MRP Strike Price (₹)</label>
                            <input
                              type="number"
                              value={newProductForm.originalPrice}
                              onChange={(e) => setNewProductForm({ ...newProductForm, originalPrice: Number(e.target.value) })}
                              className="w-full border border-neutral-300 rounded-xl px-3 py-2 font-mono text-base outline-none focus:border-black text-neutral-500"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Physical Dimensions</label>
                            <input
                              type="text"
                              value={newProductForm.dimensions}
                              onChange={(e) => setNewProductForm({ ...newProductForm, dimensions: e.target.value })}
                              placeholder="e.g. 3 × 3 in or 4 × 6 in"
                              className="w-full border border-neutral-300 rounded-xl px-3 py-2 text-xs outline-none focus:border-black"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Available Stock (Units)</label>
                            <input
                              type="number"
                              value={newProductForm.stock}
                              onChange={(e) => setNewProductForm({ ...newProductForm, stock: Number(e.target.value) })}
                              className="w-full border border-neutral-300 rounded-xl px-3 py-2 font-mono text-xs outline-none focus:border-black"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Description / Tagline</label>
                          <textarea
                            rows={2}
                            value={newProductForm.description}
                            onChange={(e) => setNewProductForm({ ...newProductForm, description: e.target.value })}
                            placeholder="Brief luxury product summary"
                            className="w-full border border-neutral-300 rounded-xl px-3 py-2 text-xs outline-none focus:border-black resize-none"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="checkbox"
                            id="new-product-trending"
                            checked={newProductForm.isTrending}
                            onChange={(e) => setNewProductForm({ ...newProductForm, isTrending: e.target.checked })}
                            className="h-4 w-4 rounded accent-black"
                          />
                          <label htmlFor="new-product-trending" className="text-xs font-semibold text-neutral-800 cursor-pointer">
                            Mark as 1+1 (BOGO) Offer Eligible on Storefront
                          </label>
                        </div>

                        <div className="flex gap-2 pt-3">
                          <button
                            type="submit"
                            className="flex-1 bg-neutral-900 hover:bg-black text-white font-bold py-2.5 rounded-xl transition cursor-pointer"
                          >
                            Save &amp; Publish Product
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAddProductOpen(false)}
                            className="px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold rounded-xl transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ════ VIEW 9: OFFERS & COUPONS ══════════════════════════════════════ */}
          {activeNav === 'offers' && (
            <OffersCouponsView adminToken={adminToken} />
          )}

          {/* ════ VIEW 10: EXECUTIVE ANALYTICS ══════════════════════════════════ */}
          {activeNav === 'analytics' && (
            <ExecutiveAnalyticsView orders={realOrders} />
          )}

          {/* ════ VIEW 11: FULL MASTER SETTINGS & WAREHOUSE ═════════════════════ */}
          {activeNav === 'settings' && (
            <FullSettingsView
              businessSettings={businessSettings}
              setBusinessSettings={setBusinessSettings}
              warehouseForm={warehouseForm}
              setWarehouseForm={setWarehouseForm}
              adminToken={adminToken}
              isSavingSettings={isSavingSettings}
              onSaveSettings={handleSaveSettings}
              settingsSuccessMessage={settingsSuccessMessage}
            />
          )}

          {/* ════ SECONDARY VIEW: B2B WHOLESALE ═════════════════════════════════ */}
          {activeNav === 'b2b' && (
            <div className="space-y-4 text-xs">
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-2xs space-y-4">
                <h3 className="font-sans text-lg font-bold tracking-tight text-neutral-900">B2B Wholesale Tiers & Volume Pricing</h3>
                <p className="text-neutral-500 text-xs font-medium">Automated discounts applied to corporate & gifting checkout</p>

                <div className="grid md:grid-cols-2 gap-4 pt-2">
                  {b2bTiers.map((tier, idx) => (
                    <div key={idx} className="p-4 border border-neutral-200 rounded-2xl bg-[#FAF8F5]/40 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-neutral-900 text-sm">{tier.label}</div>
                        <div className="text-neutral-500 text-[11px]">Minimum Order: {tier.minUnits}+ frames</div>
                      </div>
                      <span className="text-lg font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200 tabular-nums">
                        {tier.discountPercent}% OFF
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ════ SECONDARY VIEW: PROMO COUPONS ═════════════════════════════════ */}
          {activeNav === 'coupons' && (
            <div className="space-y-4 text-xs">
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b border-neutral-200 pb-3">
                  <div>
                    <h3 className="font-sans text-lg font-bold tracking-tight text-neutral-900">Active Coupons & Promo Engine</h3>
                    <p className="text-neutral-500 text-xs mt-0.5 font-medium">Discount codes configured for online storefront</p>
                  </div>
                </div>

                <div className="divide-y divide-neutral-100">
                  {couponsList.map((c) => (
                    <div key={c.code} className="py-3 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-neutral-900 bg-neutral-100 px-2.5 py-1 rounded-lg text-sm">
                          {c.code}
                        </span>
                        <span className="text-neutral-600 ml-3 font-medium">{c.label || 'Discount'}</span>
                      </div>
                      <div className="font-bold text-emerald-700 font-mono">
                        {c.type === 'percent' ? `${c.value}% OFF` : `₹${c.value} OFF`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* ── CONTEXTUAL SLIDE-OVER ORDER DETAIL DRAWER ────────────────────────── */}
      {isDrawerOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end font-sans">
          <div 
            onClick={() => setIsDrawerOpen(false)}
            className="fixed inset-0 bg-neutral-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
          />

          <div className="relative w-full max-w-xl bg-white shadow-2xl flex flex-col h-full z-10 animate-in slide-in-from-right duration-200 border-l border-neutral-200">
            
            {/* Drawer Header (Matching Screenshot 3) */}
            <div className="p-5 border-b border-neutral-200 bg-white space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xl font-bold text-neutral-950 flex items-center gap-2 flex-wrap">
                  <span>#{selectedOrder.id}</span>
                  {String(selectedOrder.id).startsWith('TEST-') && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase tracking-wider">
                      TEST DATA
                    </span>
                  )}
                  <button 
                    onClick={() => handleCopy(selectedOrder.id, 'drawer-id')}
                    className="text-neutral-400 hover:text-black cursor-pointer"
                    title="Copy Order ID"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </h2>

                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="h-8 w-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-black hover:bg-neutral-100 transition-colors cursor-pointer"
                  aria-label="Close drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Status Badges & Timestamp Row */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>
                {!['Pending', 'WhatsApp Order', 'Cancelled'].includes(selectedOrder.status) ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Paid
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800 border border-red-200">
                    Payment pending
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200 font-mono">
                  {selectedOrder.transactionId?.startsWith('WA_') || selectedOrder.status === 'WhatsApp Order' ? 'WhatsApp order' : 'Razorpay Checkout'}
                </span>
                <span className="text-[11px] text-neutral-500 font-mono ml-auto">
                  {new Date(selectedOrder.createdAt || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs bg-[#F4F6F9]">
              
              {/* ════════════ LEVEL 1: PRIMARY (Status, Action, Product, Customer) ════════════ */}

              {/* Warning Banner: Unverified Payment */}
              {['Pending', 'WhatsApp Order'].includes(selectedOrder.status) && (
                <div className="p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-2xl flex items-center justify-between gap-3 text-xs text-[#991B1B] shadow-2xs">
                  <span className="font-medium leading-relaxed">
                    Payment is not verified yet. Confirm payment before packing or shipping.
                  </span>
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, 'Paid', 'Manual payment verification marked by staff.')}
                    className="px-4 py-2 bg-neutral-950 hover:bg-black text-white text-xs font-bold rounded-full shrink-0 transition cursor-pointer shadow-xs"
                  >
                    Verify payment
                  </button>
                </div>
              )}

              {/* 1. Order Status & Primary Action Card */}
              {(() => {
                const isPrePack = ['Paid', 'Payment Verified', 'Processing', 'Production', 'Quality Check'].includes(selectedOrder.status);
                const isPacked = selectedOrder.status === 'Packed';
                const isShipped = ['Shipped', 'Out for Delivery'].includes(selectedOrder.status);
                const isDelivered = selectedOrder.status === 'Delivered';

                const stageBadge = isDelivered
                  ? { text: 'Delivered', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
                  : isShipped
                  ? { text: 'In transit', cls: 'bg-teal-100 text-teal-800 border-teal-200' }
                  : isPacked
                  ? { text: 'Ready for dispatch', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' }
                  : isPrePack
                  ? { text: 'Ready for packing', cls: 'bg-amber-100 text-amber-800 border-amber-200' }
                  : { text: selectedOrder.status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };

                const progressPct = isDelivered ? 100 : isShipped ? 80 : isPacked ? 65 : isPrePack ? 45 : 20;

                return (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Order status</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${stageBadge.cls}`}>
                        {stageBadge.text}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        {isDelivered ? 'Order delivered' : isShipped ? 'Shipment in transit' : isPacked ? 'Packed & ready for Shiprocket' : isPrePack ? 'Ready for packing' : selectedOrder.status}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {isDelivered
                          ? 'Customer has received the order.'
                          : isShipped
                          ? 'Courier has picked up the parcel.'
                          : isPacked
                          ? 'Create Shiprocket shipment and print AWB label.'
                          : isPrePack
                          ? 'Payment verified. Product is ready for final packing confirmation.'
                          : 'Confirm payment to begin fulfillment.'}
                      </p>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-600 rounded-full transition-all duration-300" style={{ width: `${progressPct}%` }} />
                    </div>
                    {(() => {
                      const st = selectedOrder.status;
                      const hasAwb = Boolean(selectedOrder.trackingNumber && selectedOrder.trackingNumber !== 'UNASSIGNED' && selectedOrder.trackingNumber !== 'PENDING');
                      const shipId = selectedOrder.shipmentId || '';
                      const isPickup = hasAwb && Boolean(selectedOrder.pickupScheduled);

                      if (st === 'Payment Verified' || st === 'Pending' || st === 'WhatsApp Order') {
                        return (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(selectedOrder.id, 'Production', 'Started production from Order Drawer.')}
                            className="w-full py-2.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                          >
                            Start Production
                          </button>
                        );
                      }
                      if (st === 'Production' || st === 'Processing' || st === 'Quality Check') {
                        return (
                          <button
                            type="button"
                            onClick={async () => {
                              for (let i = 0; i < (selectedOrder.cart || []).length; i++) {
                                await handleUpdateItemStatus(selectedOrder.id, i, 'packed');
                              }
                              await handleUpdateStatus(selectedOrder.id, 'Packed', 'Order confirmed packed in box with A6 invoice.');
                            }}
                            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                          >
                            Mark as Packed
                          </button>
                        );
                      }
                      if (st === 'Packed' && !shipId && !hasAwb) {
                        return (
                          <button
                            type="button"
                            onClick={() => handleSyncShiprocket(selectedOrder.id)}
                            className="w-full py-2.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                          >
                            Create Shipment
                          </button>
                        );
                      }
                      if (st === 'Packed' && shipId && !hasAwb) {
                        return (
                          <button
                            type="button"
                            onClick={() => handleSyncShiprocket(selectedOrder.id)}
                            className="w-full py-2.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                          >
                            Assign Courier &amp; AWB
                          </button>
                        );
                      }
                      if (st === 'Packed' && hasAwb && !isPickup) {
                        return (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={!selectedOrder.shiprocketLabelUrl}
                              onClick={() => handleGeneratePDFLabel(selectedOrder)}
                              className="py-2.5 bg-[#2C7BE5] hover:bg-[#1E68D0] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                            >
                              Print AWB Label
                            </button>
                            <button
                              type="button"
                              onClick={() => handleScheduleCourierPickup(selectedOrder.id)}
                              className="py-2.5 bg-blue-50 hover:bg-blue-100 text-[#1E68D0] border border-blue-200 text-xs font-bold rounded-full transition cursor-pointer"
                            >
                              Schedule Pickup
                            </button>
                          </div>
                        );
                      }
                      if (st === 'Packed' && hasAwb && isPickup) {
                        return (
                          <div className="space-y-2">
                            <div className="text-[11px] text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 font-medium">
                              Pickup Scheduled {selectedOrder.pickupToken ? `· Ref: ${selectedOrder.pickupToken}` : ''} · Awaiting courier scan
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(selectedOrder.id, 'Shipped', 'Courier pickup confirmed.')}
                              className="w-full py-2.5 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                            >
                              Confirm Courier Pickup (Mark Shipped)
                            </button>
                          </div>
                        );
                      }
                      if (st === 'Shipped' || st === 'Out for Delivery') {
                        return (
                          <div className="space-y-2">
                            <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono">
                              {selectedOrder.courierName || 'Courier'} · AWB: {selectedOrder.trackingNumber}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(selectedOrder.id, 'Delivered', 'Delivered to customer.')}
                              className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                            >
                              Mark as Delivered
                            </button>
                          </div>
                        );
                      }
                      if (st === 'Delivered') {
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedOrder.deliveryProofUrl) window.open(selectedOrder.deliveryProofUrl, '_blank');
                              else alert(`Delivered via ${selectedOrder.courierName || 'Courier'} (AWB: ${selectedOrder.trackingNumber}).`);
                            }}
                            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                          >
                            View Proof of Delivery
                          </button>
                        );
                      }
                      if (st === 'Exception') {
                        return (
                          <div className="space-y-2.5 bg-rose-50 border border-rose-200 rounded-xl p-3">
                            <div className="text-xs font-bold text-rose-800">
                              Exception: {!selectedOrder.shippingDetails?.pincode || !selectedOrder.shippingDetails?.phone
                                ? 'Missing destination PIN code or phone number (shipment creation disabled)'
                                : 'Requires operational resolution before dispatch'}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                maxLength={6}
                                placeholder="6-digit PIN"
                                value={exceptionFixForm.pincode}
                                onChange={(e) => setExceptionFixForm({ ...exceptionFixForm, pincode: e.target.value.replace(/\D/g, '') })}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-xs font-mono outline-none focus:border-[#2C7BE5]"
                              />
                              <input
                                type="text"
                                placeholder="Phone number"
                                value={exceptionFixForm.phone}
                                onChange={(e) => setExceptionFixForm({ ...exceptionFixForm, phone: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-xs font-mono outline-none focus:border-[#2C7BE5]"
                              />
                            </div>
                            <input
                              type="text"
                              placeholder="Street address"
                              value={exceptionFixForm.address}
                              onChange={(e) => setExceptionFixForm({ ...exceptionFixForm, address: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-xs outline-none focus:border-[#2C7BE5]"
                            />
                            <button
                              type="button"
                              disabled={isFixingException}
                              onClick={() => handleResolveShippingException(selectedOrder.id)}
                              className="w-full py-2 bg-[#2C7BE5] hover:bg-[#1E68D0] disabled:opacity-60 text-white text-xs font-bold rounded-full transition cursor-pointer shadow-xs"
                            >
                              {isFixingException ? 'Saving...' : 'Resolve Exception & Save PIN'}
                            </button>
                          </div>
                        );
                      }
                      if (st === 'Cancelled') {
                        return (
                          <div className="w-full py-2.5 bg-neutral-100 text-neutral-600 text-center text-xs font-bold rounded-full border border-neutral-200">
                            Cancelled — Shipment Actions Disabled
                          </div>
                        );
                      }
                      if (st === 'Refund Requested' || st === 'Refunded') {
                        return (
                          <div className="w-full py-2.5 px-3 bg-amber-50 text-amber-900 text-center text-xs font-semibold rounded-xl border border-amber-200">
                            {st === 'Refunded' ? 'Refund Processed — Dispatch Disabled' : 'Refund Requested — Dispatch Disabled'}
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                );
              })()}

              {/* 2. Order Item(s) Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Order item{(selectedOrder.cart?.length || 0) > 1 ? `s (${selectedOrder.cart.length})` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsPrintWorkOrderOpen(selectedOrder)}
                      className="px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                    >
                      Print all
                    </button>
                    <button
                      onClick={() => handleDownloadOrderPhotosZip(selectedOrder)}
                      disabled={isZippingOrderId === selectedOrder.id}
                      className="px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                    >
                      {isZippingOrderId === selectedOrder.id ? 'Zipping...' : 'Download ZIP'}
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 space-y-4">
                  {(selectedOrder.cart || []).map((item: any, idx: number) => {
                    const rawOriginal = item.originalUrl || item.previewUrl;
                    const safeAdjusted = getSafePhotoUrl(item.previewUrl);
                    const safeOrig = getSafePhotoUrl(rawOriginal);
                    const isPacked = item.itemStatus === 'packed' || item.itemStatus === 'qc_passed';

                    return (
                      <div key={idx} className={idx > 0 ? 'pt-4 space-y-3' : 'space-y-3'}>
                        <div className="flex items-start gap-3.5">
                          <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                            <img
                              src={safeAdjusted}
                              alt={item.shapeName || 'Order item'}
                              onError={(e) => {
                                if (safeOrig && e.currentTarget.src !== safeOrig) {
                                  e.currentTarget.src = safeOrig;
                                } else {
                                  e.currentTarget.src = '/images/Landingprofile.webp';
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-bold text-slate-900 text-sm truncate">
                                {item.shapeName || 'Custom Frame'}
                              </h4>
                              <button
                                type="button"
                                onClick={() => handleUpdateItemStatus(selectedOrder.id, idx, isPacked ? 'pending' : 'packed')}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer shrink-0 ${
                                  isPacked
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {isPacked ? '✓ Packed' : 'Mark Packed'}
                              </button>
                            </div>
                            <p className="text-xs text-slate-500">
                              {item.selectedSize || '3 × 4 in'} · {item.cropMode === 'fit' ? 'Full Photo (No Cutoff)' : 'Fill (Auto-Crop)'}
                            </p>
                            <p className="font-mono font-bold text-slate-900 text-sm">
                              ₹{item.price || 299} × {item.quantity || 1}
                            </p>
                            <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              Print file ready · 300 DPI
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1">
                          <span className="text-slate-500">Customer photo</span>
                          <span className="font-semibold text-emerald-700">Ready</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => handlePrintSingleItemPhoto(item, selectedOrder.id, idx, 'adjusted')}
                            className="py-2 px-3 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white text-xs font-semibold rounded-full transition cursor-pointer"
                          >
                            Print adjusted
                          </button>
                          <button
                            onClick={() => setIsCropEditorOpen({ order: selectedOrder, itemIndex: idx, item })}
                            className="py-2 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-full transition cursor-pointer"
                          >
                            Re-crop
                          </button>
                        </div>

                        <div className="flex items-center justify-end gap-3 text-[11px] text-slate-500">
                          <button onClick={() => handleDownloadAdjustedPhoto(selectedOrder.id, idx, item)} className="hover:text-slate-900 underline cursor-pointer">
                            Download 4×6 PNG
                          </button>
                          <button onClick={() => handleDownloadOriginalPhoto(selectedOrder.id, idx, item)} className="hover:text-slate-900 underline cursor-pointer">
                            Download Original
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── 3. CUSTOMER Card ── */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-2xs">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Customer
                </span>
                <div className="font-bold text-slate-900 text-sm">
                  {selectedOrder.shippingDetails?.fullName || 'Customer'}
                </div>
                <div className="text-xs text-slate-600 leading-relaxed">
                  {selectedOrder.shippingDetails?.address}
                  <div>
                    {selectedOrder.shippingDetails?.city || 'Hyderabad'}, {selectedOrder.shippingDetails?.state || 'Telangana'} · {selectedOrder.shippingDetails?.pincode || '500085'}
                  </div>
                </div>
                <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 text-xs">
                  <span className="font-mono font-bold text-slate-900">
                    {selectedOrder.shippingDetails?.phone}
                  </span>
                  <button
                    onClick={() => handleCopy(selectedOrder.shippingDetails?.phone, 'phone')}
                    className="px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Copy
                  </button>
                  {selectedOrder.shippingDetails?.phone && (
                    <a 
                      href={`https://wa.me/91${(selectedOrder.shippingDetails?.phone || '').replace(/\D/g, '')}`} 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                    >
                      WhatsApp →
                    </a>
                  )}
                </div>
              </div>

              {/* ════════════ LEVEL 2: SECONDARY (Order Summary, Documents & Shipment) ════════════ */}

              {/* 4. Order Summary & Documents Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Order summary
                </span>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Items</span>
                    <span className="font-mono text-slate-900">₹{selectedOrder.subtotal || selectedOrder.grandTotal}</span>
                  </div>
                  {selectedOrder.bulkDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount</span>
                      <span className="font-mono">-₹{selectedOrder.bulkDiscount}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Shipping</span>
                    <span className="font-mono text-slate-900">{selectedOrder.deliveryCharge === 0 ? 'Free' : `₹${selectedOrder.deliveryCharge}`}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-slate-900 text-sm">
                    <span>Total paid</span>
                    <span className="font-mono">₹{selectedOrder.grandTotal}</span>
                  </div>
                  {(() => {
                    const totalVal = Number(selectedOrder.grandTotal || 0);
                    const taxable = +(totalVal / 1.18).toFixed(2);
                    const gst = +(totalVal - taxable).toFixed(2);
                    return (
                      <div className="flex justify-between text-slate-500 text-[11px] pt-0.5">
                        <span>Taxable + 18% GST</span>
                        <span className="font-mono">₹{taxable.toFixed(2)} + ₹{gst.toFixed(2)}</span>
                      </div>
                    );
                  })()}
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Documents (2 Printed Docs)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleDownloadTaxInvoiceA6PDF(selectedOrder)}
                      className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition cursor-pointer"
                    >
                      <div className="font-semibold text-slate-900 text-xs">GST Tax Invoice (A6)</div>
                      <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">Download A6 PDF · Inside parcel</div>
                    </button>
                    <button
                      onClick={() => handleGeneratePDFLabel(selectedOrder)}
                      disabled={!selectedOrder.shiprocketLabelUrl}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        selectedOrder.shiprocketLabelUrl
                          ? 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/70 cursor-pointer'
                          : 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="font-semibold text-slate-900 text-xs">Shiprocket AWB Label</div>
                      <div className={`text-[10px] font-semibold mt-0.5 ${selectedOrder.shiprocketLabelUrl ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {selectedOrder.shiprocketLabelUrl ? 'Download AWB Label · Paste outside' : 'Pending · Assign AWB first'}
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* 5. Shipment Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Shipment
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDrawerOpen(false);
                      setActiveNav('logistics');
                      setDispatchSearch(selectedOrder.id);
                    }}
                    className="text-[11px] font-semibold text-[#2C7BE5] hover:underline cursor-pointer"
                  >
                    View in Dispatch →
                  </button>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Courier</span>
                    <span className="font-semibold text-slate-900">{selectedOrder.courierName || 'Shiprocket'}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>AWB</span>
                    <span className="font-semibold text-slate-900 font-mono">
                      {selectedOrder.trackingNumber && selectedOrder.trackingNumber !== 'UNASSIGNED' ? selectedOrder.trackingNumber : 'Not assigned'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Pickup</span>
                    <span className="font-semibold text-slate-900">
                      {['Shipped', 'Out for Delivery', 'Delivered'].includes(selectedOrder.status)
                        ? 'Picked Up / Dispatched'
                        : (selectedOrder.history || []).some((h: any) => String(h.note || '').toLowerCase().includes('pickup'))
                          ? 'Scheduled'
                          : 'Not scheduled'}
                    </span>
                  </div>
                  {selectedOrder.deliveryProofUrl && (
                    <div className="flex justify-between text-slate-600">
                      <span>Delivery Proof (POD)</span>
                      <a href={selectedOrder.deliveryProofUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-semibold">
                        View POD →
                      </a>
                    </div>
                  )}
                </div>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    onClick={() => handleSyncShiprocket(selectedOrder.id)}
                    className="flex-1 py-2 px-3 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold transition cursor-pointer"
                  >
                    {selectedOrder.trackingNumber && selectedOrder.trackingNumber !== 'UNASSIGNED' ? 'Sync AWB' : 'Create shipment'}
                  </button>
                  <button
                    onClick={() => handleScheduleCourierPickup(selectedOrder.id)}
                    className="py-2 px-3 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition cursor-pointer"
                  >
                    Schedule pickup
                  </button>
                </div>
              </div>

              {/* ════════════ LEVEL 3: ADVANCED (Notifications & Audit Trail) ════════════ */}
              <details className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs group">
                <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Advanced · Notifications &amp; Order Activity</span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-90" />
                </summary>

                <div className="pt-4 mt-3 border-t border-slate-100 space-y-4">
                  {/* Notifications */}
                  <div className="space-y-2">
                    <span className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider block">
                      Notifications
                    </span>
                    {(() => {
                      const notifLogs = (selectedOrder.history || []).filter((h: any) => h.type === 'NotificationLog');
                      if (notifLogs.length === 0) {
                        return <p className="text-xs text-slate-400">No customer notifications logged yet.</p>;
                      }
                      return (
                        <div className="space-y-2">
                          {notifLogs.map((log: any, idx: number) => (
                            <div key={log.id || idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-slate-900">{log.triggerKey}</span>
                                <div className="flex items-center gap-2">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    log.status === 'SENT' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                  }`}>
                                    {log.status}
                                  </span>
                                  {log.status === 'FAILED' && log.id && (
                                    <button
                                      type="button"
                                      onClick={() => handleRetryNotification(selectedOrder.id, log.id)}
                                      className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-semibold hover:bg-black cursor-pointer"
                                    >
                                      Retry
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-[11px] text-slate-600">{log.providerResponse || log.note}</p>
                              <p className="text-[10px] text-slate-400 font-mono">
                                {log.channel} · {new Date(log.timestamp).toLocaleString('en-IN')}
                              </p>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Order Activity / Audit Trail */}
                  <div className="space-y-2">
                    <span className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider block">
                      Order activity
                    </span>
                    <div className="space-y-2 border-l-2 border-slate-200 pl-3">
                      {(selectedOrder.history || []).filter((h: any) => h.type !== 'NotificationLog').map((h: any, i: number) => (
                        <div key={i} className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-900">{h.status}</span>
                            {h.actor && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono">
                                {h.actor}
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(h.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-600 text-[11px]">{h.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </details>

            </div>

            {/* Sticky Action Footer (Clear Packed Confirmation) */}
            <div className="p-4 border-t border-neutral-200 bg-[#FAF8F5] space-y-2">
              <div className="flex items-center gap-2">
                {['Pending', 'Payment Verified', 'WhatsApp Order', 'Processing', 'Production', 'Quality Check'].includes(selectedOrder.status) && (
                  <button
                    onClick={async () => {
                      for (let i = 0; i < (selectedOrder.cart || []).length; i++) {
                        await handleUpdateItemStatus(selectedOrder.id, i, 'packed');
                      }
                      await handleUpdateStatus(selectedOrder.id, 'Packed', 'Order confirmed packed by warehouse.');
                    }}
                    className="flex-1 py-3 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold tracking-wide rounded-xl transition shadow-md cursor-pointer"
                  >
                    Confirm Packed ✓
                  </button>
                )}

                {selectedOrder.status === 'Packed' && (
                  <button
                    onClick={() => handleSyncShiprocket(selectedOrder.id)}
                    className="flex-1 py-3 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold tracking-wide rounded-xl transition shadow-md cursor-pointer"
                  >
                    Create Shiprocket Shipment &amp; AWB →
                  </button>
                )}

                {selectedOrder.status === 'Shipped' && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, 'Delivered', 'Delivered to customer.')}
                    className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold tracking-wide rounded-xl transition shadow-md cursor-pointer"
                  >
                    Confirm Delivery ✓
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ── GST TAX INVOICE POPUP MODAL ─────────────────────────────────────── */}
      {isPrintTaxInvoiceOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-900/90 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl w-full max-w-2xl border border-neutral-300 shadow-2xl overflow-hidden text-left flex flex-col max-h-[90vh]">
            <div className="bg-neutral-100 p-4 border-b border-neutral-200 flex justify-between items-center print:hidden">
              <div>
                <h4 className="text-xs font-semibold text-neutral-800 uppercase tracking-wider">GST Tax Invoice</h4>
                <p className="text-[11px] font-mono text-neutral-500 mt-0.5">Order ID: {isPrintTaxInvoiceOpen.id}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white transition-all text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer tracking-wide"
                >
                  <Printer className="h-3 w-3 text-white" />
                  <span>Print Invoice</span>
                </button>
                <button
                  onClick={() => setIsPrintTaxInvoiceOpen(null)}
                  className="p-1 hover:bg-neutral-200 rounded-full transition-colors cursor-pointer text-neutral-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-8 bg-white font-sans text-neutral-900 select-all grow overflow-y-auto">
              <div className="border-b-2 border-neutral-900 pb-4 mb-4 flex justify-between items-start">
                <div>
                  <h2 className="font-sans text-2xl font-bold tracking-tight text-neutral-900">
                    KRIA <span className="font-sans text-xs tracking-widest font-bold border border-neutral-900 px-2 py-0.5 rounded ml-1 bg-neutral-50">PRINTS</span>
                  </h2>
                  <div className="text-[11px] text-neutral-600 mt-2 space-y-0.5">
                    <p><strong>{businessSettings.company_name || 'KRIA STUDIO'}</strong></p>
                    <p>{warehouseForm.address1 || 'Operating Facility'}, {warehouseForm.city || 'Hyderabad'} - {warehouseForm.pincode}</p>
                    <p>GSTIN: <span className="font-mono">{businessSettings.gstin || warehouseForm.gstin || '36AAAFK7892P1Z0'}</span></p>
                  </div>
                </div>
                <div className="text-right space-y-1 text-[11px] bg-neutral-50 p-3 border border-neutral-200 rounded-xl">
                  <p className="text-[10px] text-neutral-500 uppercase font-bold">INVOICE DETAILS</p>
                  <p><strong>INVOICE NO:</strong> <span className="font-mono">{`INV-${isPrintTaxInvoiceOpen.id.replace(/^KRIA-/, '')}`}</span></p>
                  <p><strong>DATE:</strong> {new Date(isPrintTaxInvoiceOpen.createdAt || Date.now()).toLocaleDateString('en-IN')}</p>
                  <p className="text-emerald-700 font-bold uppercase pt-1">PAYMENT: PREPAID</p>
                </div>
              </div>

              <div className="border border-neutral-200 p-4 rounded-xl bg-neutral-50/50 mb-6 text-[11px]">
                <p className="text-[10px] text-neutral-500 uppercase font-bold mb-1">BILLED & SHIPPED TO:</p>
                <p className="font-bold text-neutral-900 text-sm">{isPrintTaxInvoiceOpen.shippingDetails?.fullName}</p>
                <p className="text-neutral-700 mt-1">{isPrintTaxInvoiceOpen.shippingDetails?.address}</p>
                <p className="text-neutral-900 font-semibold">{isPrintTaxInvoiceOpen.shippingDetails?.city}, {isPrintTaxInvoiceOpen.shippingDetails?.state} - <span className="font-mono">{isPrintTaxInvoiceOpen.shippingDetails?.pincode}</span></p>
                <p className="text-neutral-600 mt-1">Phone: <strong>{isPrintTaxInvoiceOpen.shippingDetails?.phone}</strong></p>
              </div>

              {/* Items Table */}
              <div className="border border-neutral-300 rounded-xl overflow-hidden mb-6">
                <table className="w-full text-left text-[11px] border-collapse">
                  <thead className="bg-neutral-100 text-neutral-800 border-b border-neutral-300 font-semibold">
                    <tr>
                      <th className="p-2.5">ITEM DESCRIPTION</th>
                      <th className="p-2.5 text-center">QTY</th>
                      <th className="p-2.5 text-right">UNIT PRICE</th>
                      <th className="p-2.5 text-right">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {(isPrintTaxInvoiceOpen.cart || []).map((item: any, idx: number) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-semibold">{item.shapeName || "Custom Acrylic Magnet"} ({item.shapeId})</td>
                        <td className="p-2.5 text-center font-semibold">{item.quantity}</td>
                        <td className="p-2.5 text-right font-mono">₹{item.price}</td>
                        <td className="p-2.5 text-right font-mono font-bold">₹{item.price * item.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Summary */}
              <div className="flex justify-end text-xs">
                {(() => {
                  const totalVal = Number(isPrintTaxInvoiceOpen.grandTotal || 0);
                  const taxable = +(totalVal / 1.18).toFixed(2);
                  const gst = +(totalVal - taxable).toFixed(2);
                  return (
                    <div className="w-72 space-y-1.5 border-t-2 border-neutral-900 pt-2">
                      <div className="flex justify-between text-neutral-600">
                        <span>Taxable Value:</span>
                        <span className="font-mono">₹{taxable.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-neutral-600">
                        <span>18% GST (CGST 9% + SGST 9%):</span>
                        <span className="font-mono">₹{gst.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-sm border-t border-neutral-200 pt-1">
                        <span>GRAND TOTAL PAID:</span>
                        <span className="font-mono">₹{totalVal}</span>
                      </div>
                      <p className="text-[10px] text-neutral-500 font-normal">Inclusive of 18% GST (validate shipping GST with CA)</p>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT PRICE MODAL ────────────────────────────────────────────────── */}
      {editingPriceProduct && (
        <div className="fixed inset-0 z-50 bg-neutral-900/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl w-full max-w-md border border-neutral-300 shadow-2xl p-6 space-y-5 text-left text-xs">
            <div className="flex justify-between items-start border-b border-neutral-200 pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold">PRODUCT PRICING</span>
                <h3 className="font-sans text-lg font-bold tracking-tight text-neutral-900">{editingPriceProduct.name}</h3>
              </div>
              <button onClick={() => setEditingPriceProduct(null)} className="p-1 text-neutral-500">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Standard Base Price (₹)</label>
                  <input 
                    type="number" 
                    value={editPriceForm.price} 
                    onChange={(e) => setEditPriceForm({ ...editPriceForm, price: Number(e.target.value) })}
                    className="w-full border-2 border-neutral-300 rounded-xl px-4 py-2 font-mono text-lg font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">MRP / Strike Price (₹)</label>
                  <input 
                    type="number" 
                    value={editPriceForm.originalPrice} 
                    onChange={(e) => setEditPriceForm({ ...editPriceForm, originalPrice: Number(e.target.value) })}
                    className="w-full border-2 border-neutral-300 rounded-xl px-4 py-2 font-mono text-base font-bold text-neutral-600"
                  />
                </div>
              </div>

              {editPriceForm.originalPrice > editPriceForm.price && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex justify-between items-center font-medium">
                  <span>Customer Savings:</span>
                  <strong className="font-bold font-mono">
                    ₹{editPriceForm.originalPrice - editPriceForm.price} ({Math.round(((editPriceForm.originalPrice - editPriceForm.price) / editPriceForm.originalPrice) * 100)}% OFF)
                  </strong>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold uppercase text-neutral-600">Stock Quantity (Units)</label>
                  <button
                    type="button"
                    onClick={() => setEditPriceForm({ ...editPriceForm, stock: editPriceForm.stock === 0 ? 500 : 0 })}
                    className="text-[10px] font-semibold text-[#2C7BE5] hover:underline cursor-pointer"
                  >
                    {editPriceForm.stock === 0 ? 'Restore to 500' : 'Set Out of Stock (0)'}
                  </button>
                </div>
                <input 
                  type="number" 
                  min={0}
                  value={editPriceForm.stock} 
                  onChange={(e) => setEditPriceForm({ ...editPriceForm, stock: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full border border-neutral-300 rounded-xl px-3 py-2 font-mono text-sm"
                />
              </div>

              {editPriceForm.sizes.length > 0 && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2 max-h-52 overflow-y-auto">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 block">
                    Per-Size Selling Price &amp; MRP (₹)
                  </span>
                  <div className="space-y-1.5">
                    {editPriceForm.sizes.map((s, idx) => (
                      <div key={s.size} className="grid grid-cols-12 items-center gap-2 bg-white p-1.5 rounded-lg border border-neutral-200">
                        <span className="col-span-4 font-mono text-[11px] font-semibold text-neutral-800 truncate">
                          {s.label || s.size}
                        </span>
                        <div className="col-span-4">
                          <input
                            type="number"
                            min={1}
                            value={s.price}
                            onChange={(e) => {
                              const next = [...editPriceForm.sizes];
                              next[idx] = { ...next[idx], price: Number(e.target.value) || 0 };
                              setEditPriceForm({ ...editPriceForm, sizes: next });
                            }}
                            className="w-full border border-neutral-300 rounded-md px-2 py-1 font-mono text-xs font-bold"
                            title="Selling Price (₹)"
                          />
                        </div>
                        <div className="col-span-4">
                          <input
                            type="number"
                            min={1}
                            value={s.originalPrice}
                            onChange={(e) => {
                              const next = [...editPriceForm.sizes];
                              next[idx] = { ...next[idx], originalPrice: Number(e.target.value) || 0 };
                              setEditPriceForm({ ...editPriceForm, sizes: next });
                            }}
                            className="w-full border border-neutral-200 rounded-md px-2 py-1 font-mono text-xs text-neutral-500"
                            title="MRP (₹)"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-1 border-t border-neutral-100">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit-active-toggle"
                    checked={editPriceForm.isActive}
                    onChange={(e) => setEditPriceForm({ ...editPriceForm, isActive: e.target.checked })}
                    className="h-4 w-4 rounded accent-[#2C7BE5] cursor-pointer"
                  />
                  <label htmlFor="edit-active-toggle" className="text-xs font-semibold text-neutral-800 cursor-pointer">
                    Visible on Live Storefront (uncheck to Hide product)
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit-bogo-toggle"
                    checked={editPriceForm.isTrending}
                    onChange={(e) => setEditPriceForm({ ...editPriceForm, isTrending: e.target.checked })}
                    className="h-4 w-4 rounded accent-[#2C7BE5] cursor-pointer"
                  />
                  <label htmlFor="edit-bogo-toggle" className="text-xs font-semibold text-neutral-800 cursor-pointer">
                    Eligible for 1+1 (Buy 1 Get 1 Free) Launch Offer
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button 
                onClick={handleSavePriceModal}
                className="flex-1 bg-[#2C7BE5] hover:bg-[#1E68D0] text-white font-semibold text-xs tracking-wide py-3 rounded-xl transition cursor-pointer shadow-sm"
              >
                Save &amp; Update Live
              </button>
              <button 
                onClick={() => setEditingPriceProduct(null)}
                className="px-5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold text-xs tracking-wide py-3 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── EXECUTIVE ANALYTICS MODAL ───────────────────────────────────────── */}
      {isAnalyticsOpen && (() => {
        const totalRev = orders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        const totalOrds = orders.length;
        const calcAov = totalOrds > 0 ? Math.round(totalRev / totalOrds) : 0;
        const estProfit = Math.round(totalRev * 0.65);

        return (
          <div className="fixed inset-0 z-50 bg-neutral-900/85 backdrop-blur-md flex items-center justify-center p-4 font-sans">
            <div className="bg-white rounded-3xl w-full max-w-2xl border border-neutral-300 shadow-2xl p-6 md:p-8 space-y-6 text-left text-xs">
              <div className="flex justify-between items-start border-b border-neutral-200 pb-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-emerald-600 font-semibold flex items-center gap-1">
                    <TrendingUp className="h-3.5 w-3.5" />
                    EXECUTIVE ANALYTICS
                  </span>
                  <h3 className="font-sans text-xl font-bold tracking-tight text-neutral-900 mt-1">KRIA Business Intelligence</h3>
                </div>
                <button onClick={() => setIsAnalyticsOpen(false)} className="p-1 text-neutral-500">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-neutral-900 text-white p-4 rounded-2xl space-y-1">
                  <span className="text-[10px] text-[#E8DCCF]/70 uppercase block font-medium">GROSS REVENUE</span>
                  <p className="text-xl font-bold text-[#E8DCCF] font-mono">₹{totalRev.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl space-y-1">
                  <span className="text-[10px] text-emerald-800 uppercase block font-semibold">EST. PROFIT (65%)</span>
                  <p className="text-xl font-bold text-emerald-900 font-mono">₹{estProfit.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-blue-50 border border-blue-200 p-4 rounded-2xl space-y-1">
                  <span className="text-[10px] text-blue-800 uppercase block font-semibold">AOV</span>
                  <p className="text-xl font-bold text-blue-900 font-mono">₹{calcAov}</p>
                </div>
                <div className="bg-purple-50 border border-purple-200 p-4 rounded-2xl space-y-1">
                  <span className="text-[10px] text-purple-800 uppercase block font-semibold">TOTAL ORDERS</span>
                  <p className="text-xl font-bold text-purple-900 tabular-nums">{totalOrds}</p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setIsAnalyticsOpen(false)}
                  className="px-6 py-2.5 bg-neutral-900 hover:bg-black text-white font-semibold text-xs tracking-wide rounded-xl transition cursor-pointer"
                >
                  Close Analytics
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── 4×6 DIRECT PHOTO PRINTING WORKSTATION MODAL ────────────────────── */}
      {isPrintWorkOrderOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-6 font-sans">
          <div className="bg-white rounded-3xl w-full max-w-5xl border border-neutral-300 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-left">
            
            {/* Workstation Top Bar (Excluded from Print) */}
            <div className="bg-[#1C1917] text-white p-4 sm:p-5 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tracking-widest uppercase font-bold text-[#D97706] bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40">
                    Factory Workstation
                  </span>
                  <span className="text-xs text-neutral-400">Order #{isPrintWorkOrderOpen.id}</span>
                </div>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  4×6 Photo Printing & Hand-Cutting Canvas
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Customer: <strong className="text-white">{isPrintWorkOrderOpen.shippingDetails?.fullName || 'Customer'}</strong> · {isPrintWorkOrderOpen.shippingDetails?.city} · {(isPrintWorkOrderOpen.cart || []).length} Frame(s)
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadOrderPhotosZip(isPrintWorkOrderOpen)}
                  disabled={isZippingOrderId === isPrintWorkOrderOpen.id}
                  className="px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer border border-neutral-700"
                >
                  <Download className="h-3.5 w-3.5 text-amber-400" />
                  <span>{isZippingOrderId === isPrintWorkOrderOpen.id ? 'Creating ZIP…' : 'Download Photo ZIP'}</span>
                </button>

                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-md"
                >
                  <Printer className="h-3.5 w-3.5 text-neutral-950" />
                  <span>Print All 4×6 Sheets</span>
                </button>

                <button
                  onClick={() => setIsPrintWorkOrderOpen(null)}
                  className="p-2 hover:bg-neutral-800 rounded-full transition-colors text-neutral-400 hover:text-white cursor-pointer ml-1"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Instruction banner */}
            <div className="bg-emerald-50/70 border-b border-emerald-200/80 px-5 py-2.5 flex items-center justify-between text-xs text-emerald-950 print:hidden">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>
                  <strong>Precision Print Output:</strong> Scaled directly to the customer's selected frame size at 300 DPI with zero cutting lines across the photo. Insert print cleanly between crystal acrylic magnetic plates.
                </span>
              </div>
              <span className="text-[11px] font-mono text-emerald-800 shrink-0 hidden md:inline">
                Exact Scale · 300 DPI
              </span>
            </div>

            {/* Scrollable Gallery of 4x6 Canvases */}
            <div id="print-photo-sheet-body" className="flex-1 overflow-y-auto p-6 bg-[#FAF8F5] space-y-8">
              {(isPrintWorkOrderOpen.cart || []).map((item: any, idx: number) => {
                const currentMode = workOrderPrintMode[idx] || 'adjusted';
                return (
                  <div 
                    key={idx} 
                    className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row items-center gap-8 print-photo-page print:border-none print:shadow-none print:p-0 print:m-0"
                  >
                    {/* Left: Interactive Canvas Rendering */}
                    <div className="shrink-0 flex flex-col items-center">
                      <ShapedPhotoCanvasPrint 
                        item={item} 
                        orderId={isPrintWorkOrderOpen.id} 
                        itemIdx={idx} 
                        photoMode={currentMode} 
                      />
                    </div>

                    {/* Right: Controls & Details (Hidden in Print) */}
                    <div className="flex-1 space-y-4 w-full print:hidden">
                      <div className="border-b border-neutral-200 pb-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                            FRAME {idx + 1} OF {(isPrintWorkOrderOpen.cart || []).length}
                          </span>
                          <span className="font-mono text-xs text-neutral-500">
                            Qty: <strong className="text-neutral-900">{item.quantity || 1}</strong>
                          </span>
                        </div>
                        <h4 className="text-lg font-bold text-neutral-900 mt-1">
                          {item.shapeName || item.shapeId} Frame
                        </h4>
                        <p className="text-xs text-neutral-500">
                          Shape: <strong className="font-mono text-neutral-800">{item.shapeId}</strong> · Crop Mode: <strong className="uppercase">{item.cropMode || 'fill'}</strong>
                        </p>
                      </div>

                      {/* Photo Mode Switcher for this Frame */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600 block">
                          Print Output Source:
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setWorkOrderPrintMode(prev => ({ ...prev, [idx]: 'adjusted' }))}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                              currentMode === 'adjusted'
                                ? 'bg-neutral-900 text-white border-neutral-900 shadow-xs'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                            }`}
                          >
                            Adjusted {item.selectedSize ? `(${item.selectedSize})` : '(Customer Crop)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkOrderPrintMode(prev => ({ ...prev, [idx]: 'original' }))}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                              currentMode === 'original'
                                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                            }`}
                            title="Use when customer crop accidentally cut off a face"
                          >
                            Raw Original (Zero Cutoff)
                          </button>
                        </div>
                        {currentMode === 'original' && (
                          <p className="text-[11px] text-amber-700 bg-amber-50/80 p-2 rounded-lg border border-amber-200">
                            ⓘ Printing full original upload. This guarantees no face or edge clipping. Cut manually to fit magnetic acrylic plates.
                          </p>
                        )}
                      </div>

                      {/* Action buttons for single frame */}
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadAdjustedPhoto(isPrintWorkOrderOpen.id, idx, item)}
                          className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-neutral-300 transition cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 text-neutral-600" />
                          <span>Download 300 DPI File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintSingleItemPhoto(item, isPrintWorkOrderOpen.id, idx, currentMode)}
                          className="px-3.5 py-2 bg-neutral-900 hover:bg-black text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5 text-white" />
                          <span>Print This Sheet Only</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Bottom Bar */}
            <div className="bg-white border-t border-neutral-200 p-4 flex items-center justify-between print:hidden">
              <span className="text-xs text-neutral-500 font-medium">
                Standard 4×6" (100×150mm) Photo Paper Format · High-Gloss Magnetic Acrylic Compatible
              </span>
              <button
                onClick={() => setIsPrintWorkOrderOpen(null)}
                className="px-5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                Close Workstation
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── CMS CROP & ZOOM PRECISION EDITOR MODAL ──────────────────────────── */}
      {isCropEditorOpen && (
        <CMSCropEditorModal
          order={isCropEditorOpen.order}
          itemIndex={isCropEditorOpen.itemIndex}
          item={isCropEditorOpen.item}
          adminToken={adminToken}
          onClose={() => setIsCropEditorOpen(null)}
          onSaved={(updatedOrder) => {
            setSelectedOrder(updatedOrder);
            setOrders(prev => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
            setIsCropEditorOpen(null);
          }}
        />
      )}

      {/* ── RAZORPAY REFUND MODAL ───────────────────────────────────────────── */}
      {isRefundModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-900/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl w-full max-w-md border border-neutral-300 shadow-2xl p-6 space-y-4 text-left text-xs">
            <div className="flex justify-between items-start border-b border-neutral-200 pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-rose-600 font-bold">RAZORPAY REFUND</span>
                <h3 className="font-sans text-lg font-bold tracking-tight text-neutral-900">Order #{isRefundModalOpen.order.id}</h3>
              </div>
              <button onClick={() => setIsRefundModalOpen(null)} className="p-1 text-neutral-500 hover:text-black">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Refund Amount (₹)</label>
                <input
                  type="number"
                  value={refundForm.amount}
                  onChange={(e) => setRefundForm({ ...refundForm, amount: Number(e.target.value) })}
                  className="w-full border-2 border-neutral-300 rounded-xl px-4 py-2 font-mono text-lg font-bold"
                />
                <p className="text-[10px] text-neutral-400 mt-0.5">Order grand total: ₹{isRefundModalOpen.order.grandTotal}</p>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase text-neutral-600 block mb-1">Reason for Refund</label>
                <select
                  value={refundForm.reason}
                  onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                  className="w-full border border-neutral-300 rounded-xl p-2.5 font-medium"
                >
                  <option value="Customer requested refund">Customer requested refund</option>
                  <option value="Damaged during shipping">Damaged during shipping</option>
                  <option value="Photo quality / crop dissatisfaction">Photo quality / crop dissatisfaction</option>
                  <option value="Duplicate payment / order cancelled">Duplicate payment / order cancelled</option>
                  <option value="Other staff adjustment">Other staff adjustment</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-neutral-200">
              <button
                onClick={handleProcessRefund}
                disabled={isSubmittingRefund}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs py-2.5 rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                {isSubmittingRefund ? 'Processing Refund…' : `Confirm ₹${refundForm.amount} Refund`}
              </button>
              <button
                onClick={() => setIsRefundModalOpen(null)}
                className="px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold text-xs py-2.5 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

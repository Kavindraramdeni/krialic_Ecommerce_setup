import React, { useState, useEffect } from 'react';
import { 
  ArrowRight, ShieldCheck, Truck, Sparkles, Star, Plus, Minus, 
  Check, Gift, Heart, Eye, CheckCircle2 
} from 'lucide-react';
import { BASE_SHAPES, RETURN_GIFTS, fetchLiveCatalogShapes } from '../data';
import { MagnetShape, MagnetShapeId, ReturnGiftProduct, CartItem } from '../types';
import { SHAPE_SAMPLE_IMAGES } from '../lib/shapePreview';
import CustomizeModal from './CustomizeModal';

interface StoreHomeProps {
  onCustomize: (shapeId?: MagnetShapeId, size?: string) => void;
  onAddToCart?: (item: CartItem) => void;
  onDirectCheckout?: (item: CartItem) => void;
  onOpenGallery?: () => void;
  onOpenBOGO?: () => void;
  onOpenReturnGiftDetail?: (gift: ReturnGiftProduct) => void;
}

export default function StoreHome({ 
  onCustomize, 
  onAddToCart, 
  onDirectCheckout,
  onOpenGallery,
  onOpenBOGO,
  onOpenReturnGiftDetail
}: StoreHomeProps) {
  // Live customizable frame products from Supabase catalog (with instant BASE_SHAPES fallback)
  const [customizableFrames, setCustomizableFrames] = useState<MagnetShape[]>(() =>
    BASE_SHAPES.filter(s => ['love', 'circle', 'polaroid', 'grande'].includes(s.id))
  );

  useEffect(() => {
    let active = true;
    fetchLiveCatalogShapes()
      .then((shapes) => {
        if (!active) return;
        setCustomizableFrames(
          shapes.filter(s => ['love', 'circle', 'polaroid', 'grande'].includes(s.id))
        );
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const [customizerGift, setCustomizerGift] = useState<ReturnGiftProduct | null>(null);

  // Return Gifts quantity state
  const [returnGiftQuantities, setReturnGiftQuantities] = useState<Record<string, number>>({
    'rg-ganesha': 1,
    'rg-teddy': 1,
    'rg-wedding': 1,
    'rg-mandala': 1
  });

  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Full-screen Hero auto-transition (every 2 seconds) between Landing image & Statement Grande preview image
  const heroImages = [
    { src: '/images/Landingprofile.webp', alt: 'KRIA luxury acrylic magnetic photo frame' },
    { src: SHAPE_SAMPLE_IMAGES.grande || '/images/acrylic_magnets_hero_1782423101134.webp', alt: 'Statement Grande square and rectangle acrylic magnets' }
  ];
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroImages.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [heroImages.length]);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY || 0);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleQtyChange = (id: string, delta: number) => {
    setReturnGiftQuantities(prev => ({
      ...prev,
      [id]: Math.max(1, Math.min(500, (prev[id] || 1) + delta))
    }));
  };

  const handleAddReturnGift = (gift: ReturnGiftProduct, checkoutImmediately = false) => {
    const qty = returnGiftQuantities[gift.id] || 1;
    const cartItem: CartItem = {
      id: `rg-${gift.id}-${Date.now()}`,
      shapeId: gift.shapeId,
      shapeName: `${gift.name} (${gift.dimensions})`,
      quantity: qty,
      previewUrl: gift.imageUrl,
      originalUrl: gift.imageUrl,
      photoName: `${gift.name} - Return Gift`,
      captionText: '',
      photoScale: 1,
      photoPanX: 0,
      photoPanY: 0,
      cropMode: 'fill',
      price: gift.price,
      selectedSize: gift.dimensions,
      isReturnGift: true
    };

    if (checkoutImmediately && onDirectCheckout) {
      onDirectCheckout(cartItem);
      return;
    }

    if (onAddToCart) {
      onAddToCart(cartItem);
      setAddedIds(prev => ({ ...prev, [gift.id]: true }));
      setTimeout(() => {
        setAddedIds(prev => ({ ...prev, [gift.id]: false }));
      }, 2000);
    }
  };

  return (
    <div className="page-enter pb-28 md:pb-12 text-[#111111]">
      {/* ── 1. FULL-SCREEN PARALLAX HERO SECTION ───────────────────────── */}
      <section className="relative w-full overflow-hidden bg-[#1a1714] text-[#FAF8F5] min-h-[calc(100vh-4.5rem)] flex flex-col justify-end shadow-xl">
        {/* Parallax Crossfading Background Images (Auto-transition every 2s) */}
        <div
          className="absolute inset-0 will-change-transform pointer-events-none"
          style={{
            transform: `translate3d(0, ${Math.min(scrollY * 0.22, 140)}px, 0)`
          }}
        >
          {heroImages.map((img, idx) => {
            const isActive = idx === heroSlideIdx;
            return (
              <img
                key={img.src}
                src={img.src}
                alt={img.alt}
                className={`absolute inset-0 w-full h-full object-cover transition-all duration-1000 ease-in-out ${
                  isActive ? 'opacity-80 scale-105' : 'opacity-0 scale-100'
                }`}
              />
            );
          })}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20 pointer-events-none" />

        {/* Floating BOGO Callout Pill & Slide Indicators */}
        <div className="relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onOpenBOGO}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#9E1B32] to-[#B8860B] text-white text-[11px] font-bold uppercase tracking-wider shadow-lg hover:scale-105 transition cursor-pointer"
          >
            <Gift className="h-3.5 w-3.5" />
            <span>Launch Offer: Buy 1 Get 1 Free</span>
          </button>

          <div className="flex items-center gap-1.5 bg-black/35 backdrop-blur-md px-2.5 py-1.5 rounded-full border border-white/15">
            {heroImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setHeroSlideIdx(idx)}
                aria-label={`Hero slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === heroSlideIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-10 sm:pb-16 pt-24 mt-auto">
          <div className="space-y-4 max-w-2xl">
            <p className="text-[10px] tracking-[0.28em] uppercase text-[#E8DCCF] font-semibold flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#C4A574]" />
              Handmade 3mm Acrylic · Made in India
            </p>
            <h1 className="font-serif text-[2.45rem] sm:text-5xl lg:text-6xl leading-[1.05] font-light">
              Your photo.
              <br />
              <span className="italic font-serif font-medium text-[#FAF8F5]">A keepsake they keep.</span>
            </h1>
            <p className="text-xs sm:text-sm text-white/85 max-w-lg leading-relaxed font-light">
              Made-to-order magnetic acrylic fridge frames. Choose from our 4 iconic shapes or explore pre-designed return gifts for weddings and milestones.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onCustomize()}
                className="inline-flex items-center gap-2 rounded-full bg-white text-neutral-900 px-6 py-3.5 text-xs font-bold tracking-wider uppercase shadow-md hover:bg-neutral-100 transition cursor-pointer active:scale-95"
              >
                <span>Customize Yours</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#return-gifts-section"
                className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md text-white border border-white/25 px-5 py-3.5 text-xs font-semibold tracking-wider uppercase hover:bg-white/25 transition cursor-pointer"
              >
                <span>Return Gifts</span>
              </a>
              <span className="text-[11px] text-white/75 ml-1">
                From ₹199 · Free shipping on ₹699+
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2 & 3. PARALLAX STUDIO BAND: TRUST + PERSONALIZED FRAMES ───── */}
      <div className="relative overflow-hidden py-8 sm:py-12">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 pointer-events-none will-change-transform transition-transform duration-300 ease-out"
          style={{
            backgroundImage: `url('/images/soft_abstract_bg_1782458126047.webp')`,
            transform: `translate3d(0, ${Math.max(-40, Math.min(40, (scrollY - 500) * 0.07))}px, 0) scale(1.12)`
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5] via-[#FAF8F5]/65 to-[#FAF8F5] pointer-events-none" />

        {/* ── 2. TRUST VALUE PROPOSITIONS ───────────────────────────────── */}
        <section className="relative z-10 mx-auto max-w-6xl px-4 grid grid-cols-3 gap-2.5 sm:gap-4">
        {[
          { icon: Sparkles, title: '3mm Cast Acrylic', subtitle: 'Diamond-cut clarity' },
          { icon: Truck, title: 'Express Delivery', subtitle: '2–4 days across India' },
          { icon: ShieldCheck, title: 'Neodymium Magnet', subtitle: 'Scratch-free firm grip' },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-neutral-200/80 bg-white/95 backdrop-blur-xs p-3 sm:p-4 text-center shadow-xs">
            <item.icon className="h-4 w-4 sm:h-5 sm:w-5 mx-auto text-[#A38A6E] mb-1.5" />
            <p className="text-[11px] sm:text-xs font-semibold text-neutral-900">{item.title}</p>
            <p className="text-[9px] sm:text-[10px] text-neutral-500 hidden sm:block">{item.subtitle}</p>
          </div>
        ))}
      </section>

      {/* ── 3. SECTION 1: CUSTOMIZABLE FRAMES (4 PRODUCTS) ────────────── */}
      <section id="shop-frames-section" className="relative z-10 mx-auto max-w-6xl px-4 mt-10 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] tracking-[0.24em] uppercase text-[#A38A6E] font-bold">1. Personalized Frames</span>
              <span className="px-2 py-0.5 rounded-full bg-neutral-900 text-white text-[9px] font-mono">4 Shapes</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-light text-neutral-950 mt-1">
              Upload your photo & pick a <span className="italic font-serif">frame</span>
            </h2>
            <p className="text-xs text-neutral-500 mt-1 max-w-md">
              Each shape features multiple sizes. Crop directly from your phone and preview before ordering.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCustomize()}
            className="text-xs font-semibold text-neutral-900 hover:text-[#A38A6E] flex items-center gap-1.5 underline underline-offset-4 cursor-pointer self-start sm:self-end"
          >
            <span>Open Customizer Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* The 4 Frame Products Grid · 4*1 on Desktop (lg:grid-cols-4), 2x2 on Mobile */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {customizableFrames.map((shape) => {
            const isOutOfStock = shape.stock === 0;
            return (
            <div
              key={shape.id}
              className={`bg-white rounded-2xl sm:rounded-3xl border border-neutral-200/80 p-3 sm:p-5 shadow-xs transition-all duration-300 flex flex-col justify-between group ${isOutOfStock ? 'opacity-75' : 'hover:shadow-xl'}`}
            >
              {/* Product Visual Container */}
              <div 
                onClick={() => !isOutOfStock && onCustomize(shape.id)}
                className={`relative aspect-[4/5] rounded-xl sm:rounded-2xl overflow-hidden bg-[#FAF6F0] mb-2.5 sm:mb-3.5 ${isOutOfStock ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <img
                  src={SHAPE_SAMPLE_IMAGES[shape.id] || '/images/Landingprofile.webp'}
                  alt={shape.name}
                  className={`w-full h-full object-cover transition-transform duration-500 ${isOutOfStock ? 'grayscale' : 'group-hover:scale-105'}`}
                />
                {isOutOfStock ? (
                  <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 rounded-full bg-rose-600 px-2.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-bold text-white shadow-xs uppercase">
                    Out of Stock
                  </span>
                ) : (
                  <span className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 rounded-full bg-white/90 backdrop-blur-md px-1.5 sm:px-2 py-0.5 font-mono text-[9px] sm:text-[10px] font-bold text-neutral-900 shadow-xs">
                    From ₹{shape.sizes ? Math.min(...shape.sizes.map(s => s.price)) : shape.price}
                  </span>
                )}

                {!isOutOfStock && (
                  <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="rounded-full bg-white text-neutral-900 px-3 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider shadow-md">
                      Customize →
                    </span>
                  </div>
                )}
              </div>

              {/* Title & Tagline */}
              <div className="space-y-1 sm:space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2">
                  <h3 className="font-serif text-sm sm:text-lg font-medium text-neutral-950 truncate">
                    {shape.name}
                  </h3>
                  <span className="text-[10px] sm:text-xs font-bold font-mono text-neutral-900">
                    ₹{shape.price}
                  </span>
                </div>

                {/* Available Sizes Pills: Only size, without price */}
                {shape.sizes && shape.sizes.length > 0 && (
                  <div className="pt-1 sm:pt-2">
                    <span className="text-[8px] sm:text-[9px] font-mono uppercase tracking-wider text-neutral-400 font-semibold block mb-1">
                      Available Sizes:
                    </span>
                    <div className="flex flex-wrap gap-1 sm:gap-1.5">
                      {shape.sizes.map((s) => (
                        <button
                          key={s.size}
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => !isOutOfStock && onCustomize(shape.id, s.size)}
                          className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#FAF8F5] hover:bg-neutral-900 hover:text-white disabled:opacity-50 disabled:pointer-events-none border border-neutral-200 text-[9px] sm:text-[10px] font-mono text-neutral-800 transition cursor-pointer font-medium"
                          title={`Customize ${shape.name} in ${s.size}`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Button */}
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => !isOutOfStock && onCustomize(shape.id)}
                className="mt-3 sm:mt-4 w-full rounded-xl sm:rounded-2xl bg-neutral-900 disabled:bg-neutral-300 disabled:text-neutral-500 text-white py-2 sm:py-2.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider hover:bg-neutral-800 transition flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer disabled:cursor-not-allowed shadow-xs active:scale-95"
              >
                <Sparkles className="h-3 w-3 text-[#E8DCCF]" />
                <span>{isOutOfStock ? 'Out of Stock' : 'Customize Now'}</span>
              </button>
            </div>
            );
          })}
        </div>
      </section>
      </div>

      {/* ── 4. SECTION 2: RETURN GIFTS (4 PRODUCTS · FIXED ART) ────────── */}
      <section id="return-gifts-section" className="mx-auto max-w-6xl px-4 mt-10 scroll-mt-20">
        <div className="relative overflow-hidden bg-[#FAF6F0] rounded-[2.5rem] border border-[#E8DCCF]/80 p-6 sm:p-10 shadow-xs">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none will-change-transform transition-transform duration-300 ease-out"
            style={{
              backgroundImage: `url('/images/clean_studio_bg_1782458110845.webp')`,
              transform: `translate3d(0, ${Math.max(-35, Math.min(35, (scrollY - 1200) * 0.06))}px, 0) scale(1.12)`
            }}
          />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] tracking-[0.24em] uppercase text-[#9E1B32] font-bold">2. Ready-Made Keepsakes</span>
                <span className="px-2 py-0.5 rounded-full bg-[#9E1B32] text-white text-[9px] font-mono">Return Gifts</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-4xl font-light text-neutral-950 mt-1">
                Curated <span className="italic font-serif">Return Gifts</span> with Fixed Art
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 mt-1 max-w-xl font-light">
                High-end acrylic magnets featuring auspicious blessings, wedding gratitude, and baby milestones. Pre-designed with fixed artwork — add directly to your bag or buy in bulk!
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[#9E1B32] bg-white px-3 py-1.5 rounded-full border border-[#9E1B32]/30 shadow-xs">
              <Gift className="h-3.5 w-3.5" />
              <span>Bulk discounts auto-applied at checkout</span>
            </div>
          </div>

          {/* The 4 Return Gift Products Grid · 4*1 on Desktop (lg:grid-cols-4), 2x2 on Mobile */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {RETURN_GIFTS.map((gift, index) => {
              const isCustomizer = index === 0;

              return (
                <div
                  key={gift.id}
                  className="bg-white rounded-2xl sm:rounded-3xl border border-neutral-200/90 p-3 sm:p-5 shadow-xs hover:shadow-lg transition-all flex flex-col justify-between group"
                >
                  {/* Frame Preview: Click opens Dialog for product 1, or Product Page for products 2,3,4 */}
                  <div 
                    onClick={() => {
                      if (isCustomizer) {
                        setCustomizerGift(gift);
                      } else if (onOpenReturnGiftDetail) {
                        onOpenReturnGiftDetail(gift);
                      }
                    }}
                    className="relative aspect-[4/5] rounded-xl sm:rounded-2xl overflow-hidden bg-[#1a1714] mb-2.5 sm:mb-3.5 cursor-pointer"
                  >
                    <img
                      src={gift.imageUrl}
                      alt={gift.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5">
                      <span className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-semibold text-white tracking-wide uppercase ${
                        isCustomizer ? 'bg-[#9E1B32]' : 'bg-black/60 backdrop-blur-md'
                      }`}>
                        {isCustomizer ? 'Customizer' : 'Fixed Art'}
                      </span>
                    </div>
                    <div className="absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5">
                      <span className="rounded-full bg-white/95 px-1.5 sm:px-2 py-0.5 font-mono text-[9px] sm:text-[10px] font-bold text-neutral-900 shadow-xs">
                        ₹{gift.price}
                      </span>
                    </div>
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="rounded-full bg-white text-neutral-900 px-3 sm:px-3.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider shadow-md">
                        {isCustomizer ? 'Customize Now →' : 'Order Now →'}
                      </span>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="space-y-1 sm:space-y-1.5 flex-1">
                    <span className="text-[8px] sm:text-[10px] font-mono text-[#A38A6E] font-semibold block uppercase truncate">
                      {gift.category}
                    </span>
                    <h3 
                      onClick={() => {
                        if (isCustomizer) {
                          setCustomizerGift(gift);
                        } else if (onOpenReturnGiftDetail) {
                          onOpenReturnGiftDetail(gift);
                        }
                      }}
                      className="font-serif text-xs sm:text-base font-medium text-neutral-950 leading-snug cursor-pointer hover:underline line-clamp-2"
                    >
                      {gift.name}
                    </h3>
                    <div className="text-[9px] sm:text-[10px] text-neutral-500 font-mono">
                      Size: {gift.dimensions}
                    </div>
                  </div>

                  {/* Action Button: Customize for 1st product, Order Now for remaining products */}
                  <div className="pt-2 sm:pt-4">
                    {isCustomizer ? (
                      <button
                        type="button"
                        onClick={() => setCustomizerGift(gift)}
                        className="w-full py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold uppercase tracking-wider bg-neutral-900 text-white hover:bg-neutral-800 transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer shadow-xs active:scale-95"
                      >
                        <Sparkles className="h-3 w-3 text-[#E8DCCF]" />
                        <span>Customize →</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenReturnGiftDetail && onOpenReturnGiftDetail(gift)}
                        className="w-full py-2 sm:py-2.5 px-2 sm:px-3 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold uppercase tracking-wider bg-neutral-900 text-white hover:bg-neutral-800 transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer shadow-xs active:scale-95"
                      >
                        <span>Order Now →</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 5. PARALLAX LIFESTYLE BAND: TESTIMONIAL & FAQS ─────────────── */}
      <div className="relative overflow-hidden py-12 mt-10">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none will-change-transform transition-transform duration-300 ease-out"
          style={{
            backgroundImage: `url('/images/luxury_living_room_bg_1782458094193.webp')`,
            transform: `translate3d(0, ${Math.max(-35, Math.min(35, (scrollY - 1800) * 0.06))}px, 0) scale(1.12)`
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5] via-[#FAF8F5]/75 to-[#FAF8F5] pointer-events-none" />

      {/* ── 3. TESTIMONIAL HIGHLIGHT ───────────────────────────────────── */}
      <section className="relative z-10 mx-auto max-w-6xl px-4">
        <div className="rounded-3xl bg-white/95 backdrop-blur-xs border border-neutral-200/80 p-6 sm:p-10 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-[#C4A574]">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-current" />
              ))}
            </div>
            <p className="font-serif text-xl sm:text-2xl italic text-neutral-900 leading-snug">
              “Looked like a high-end art gallery piece. Our wedding guests loved the magnetic keepsakes!”
            </p>
            <p className="text-xs text-neutral-500">
              Pooja &amp; Rohit · 200 Wedding Return Favors
            </p>
          </div>

          {onOpenGallery && (
            <button
              type="button"
              onClick={onOpenGallery}
              className="shrink-0 px-6 py-3 rounded-full bg-[#FAF8F5] border border-neutral-300 text-neutral-900 hover:border-black font-semibold text-xs uppercase tracking-wider transition cursor-pointer"
            >
              View Visual Gallery →
            </button>
          )}
        </div>
      </section>

      {/* ── 4. FAQS ───────────────────────────────────────────────────── */}
      <section id="faqs-section" className="relative z-10 mx-auto max-w-6xl px-4 mt-8 space-y-2 scroll-mt-20">
        <h3 className="font-serif text-xl sm:text-2xl font-light text-neutral-950 mb-3 text-center sm:text-left">
          Frequently asked questions
        </h3>
        {[
          {
            q: 'How do I upload and crop my photos for the frames?',
            a: 'Select any of our 4 customizable shapes (Heart, Circle, Polaroid, or Grande), tap "Customize Now", and upload your photo directly from your phone. You can choose your size, toggle between auto-crop and full photo no-cutoff, zoom, pan, and add text captions in real time.'
          },
          {
            q: 'What are Return Gifts and do I need to upload a photo for them?',
            a: 'No upload needed! Return Gifts are pre-designed luxury acrylic magnetic frames with fixed, high-definition auspicious artwork (such as Shubh Labh Ganesha, Nursery Birthday Teddy, Floral Wedding Favors, and Golden Mandalas). You can directly select quantity and add to cart.'
          },
          {
            q: 'What sizes are available for each frame shape?',
            a: 'Heart: 2×2, 3×3, and 4×4 inch. Circle: 2×2, 3×3, and 4×4 inch. Polaroid: 2×3 and 3×4 inch. Statement Grande: 2×2, 3×3, 4×4, 3.5×2.5, 3×4, and 4×6 inch.'
          },
          {
            q: 'How does shipping and delivery work across India?',
            a: 'Every custom frame is handcrafted within 24–48 hours in our studio and shipped via express courier partners. Free express shipping is automatically applied on orders above ₹699.'
          }
        ].map((faq, i) => (
          <button
            key={faq.q}
            type="button"
            onClick={() => setOpenFaq(openFaq === i ? null : i)}
            className="w-full text-left rounded-2xl border border-neutral-200/80 bg-white px-5 py-4 transition hover:border-neutral-400 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-medium text-neutral-900">{faq.q}</span>
              <span className="text-neutral-400 text-lg leading-none">{openFaq === i ? '−' : '+'}</span>
            </div>
            {openFaq === i && (
              <p className="mt-2 text-xs text-neutral-500 leading-relaxed font-light">{faq.a}</p>
            )}
          </button>
        ))}
      </section>
      </div>

      {/* Customize Dialog Box for Return Gift #1 */}
      {customizerGift && (
        <CustomizeModal
          isOpen={!!customizerGift}
          onClose={() => setCustomizerGift(null)}
          shape={{
            id: customizerGift.shapeId || 'arch',
            name: customizerGift.name,
            price: customizerGift.price,
            originalPrice: customizerGift.originalPrice,
            dimensions: customizerGift.dimensions,
            description: customizerGift.description,
            shapeClass: 'shape-arch',
            frameRatio: 'aspect-[3/4]',
            tagline: customizerGift.tagline,
            sizes: [
              { size: '2 × 2"', label: '2 × 2 in', price: 199, originalPrice: 299 },
              { size: '3 × 3"', label: '3 × 3 in', price: 249, originalPrice: 349 },
              { size: '3 × 4"', label: '3 × 4 in', price: customizerGift.price, originalPrice: customizerGift.originalPrice || Math.round(customizerGift.price * 1.35) }
            ]
          }}
          onAddToCart={(item) => {
            if (onAddToCart) onAddToCart(item);
            setCustomizerGift(null);
          }}
        />
      )}
    </div>
  );
}

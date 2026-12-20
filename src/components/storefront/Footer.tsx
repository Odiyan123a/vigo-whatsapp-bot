/* ===================================================================
   Storefront Footer — Clean, High-Trust Modern Retail Footer
   =================================================================== */

import Link from 'next/link';
import {
  ShieldCheck,
  Truck,
  RotateCcw,
  Headphones,
  Mail,
  MapPin,
  ExternalLink,
} from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-gray-200/80 bg-white text-gray-600">
      {/* Trust Strip */}
      <div className="border-b border-gray-100 bg-gray-50/50 py-8">
        <div className="vigo-container grid grid-cols-2 gap-6 sm:grid-cols-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-gray-200/70 text-gray-900 shadow-xs">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900">
                All-India Delivery
              </h4>
              <p className="mt-0.5 text-xs text-gray-500">
                Express dispatch within 24-48 hrs
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-gray-200/70 text-gray-900 shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900">
                Secure Checkout
              </h4>
              <p className="mt-0.5 text-xs text-gray-500">
                Instant UPI & Cash on Delivery
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-gray-200/70 text-gray-900 shadow-xs">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900">
                7-Day Returns
              </h4>
              <p className="mt-0.5 text-xs text-gray-500">
                Hassle-free exchange policy
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-gray-200/70 text-gray-900 shadow-xs">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900">
                Help & Support
              </h4>
              <p className="mt-0.5 text-xs text-gray-500">
                Dedicated WhatsApp assistance
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="vigo-container py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand Intro (2 cols) */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-block text-2xl font-black tracking-widest text-gray-900">
              V I G O
            </Link>
            <p className="max-w-sm text-sm text-gray-500 leading-relaxed">
              Curated everyday essentials, modern sunglasses, luxury-grade timepieces, and trendy lifestyle accessories crafted for the contemporary individual.
            </p>
            <div className="flex items-center gap-3 pt-1 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 font-semibold border border-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Verified Retail Store
              </span>
              <span>Kerala & All-India</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-gray-900">
              Shop
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="transition hover:text-black hover:underline">
                  All Collections
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="transition hover:text-black hover:underline">
                  Trending Watches
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="transition hover:text-black hover:underline">
                  Designer Sunglasses
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="transition hover:text-black hover:underline">
                  New Arrivals
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Service */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-gray-900">
              Customer Care
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                {process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ? (
                  <a
                    href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER}?text=Hi%20Vigo%20Store,%20I%20need%20help%20with%20an%20order`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition hover:text-black hover:underline"
                  >
                    WhatsApp Support
                  </a>
                ) : (
                  <span className="text-gray-400">WhatsApp Support unavailable</span>
                )}
              </li>
              <li>
                <Link href="/checkout" className="transition hover:text-black hover:underline">
                  Express Checkout
                </Link>
              </li>
              <li>
                <span className="text-gray-400">Order Tracking (via WhatsApp)</span>
              </li>
              <li>
                <span className="text-gray-400">7-Day Replacement Policy</span>
              </li>
            </ul>
          </div>

          {/* Payment & Security */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-gray-900">
              Payment Methods
            </h4>
            <p className="text-xs text-gray-500">
              We accept all major payment modes across India:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
                BHIM UPI
              </span>
              <span className="rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
                Google Pay
              </span>
              <span className="rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
                PhonePe
              </span>
              <span className="rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
                Paytm
              </span>
              <span className="rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-700 shadow-2xs bg-emerald-50/50">
                Cash On Delivery
              </span>
            </div>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-gray-100 pt-8 sm:flex-row text-xs text-gray-400">
          <p>© {new Date().getFullYear()} VIGO STORE. All rights reserved.</p>
          <p className="text-gray-400">
            Handcrafted for quality, speed & seamless shopping.
          </p>
        </div>
      </div>
    </footer>
  );
}

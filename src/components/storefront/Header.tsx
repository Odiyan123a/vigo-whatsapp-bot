'use client';

/* ===================================================================
   Storefront Header — Clean Luxury Navigation with Announcement Bar
   =================================================================== */

import Link from 'next/link';
import { ShoppingBag, Search, MessageSquare, Shield, Menu, X } from 'lucide-react';
import { useState } from 'react';

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

  return (
    <div className="fixed inset-x-0 top-0 z-50">
      {/* Top Announcement Bar */}
      <div className="bg-gray-950 px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-white sm:text-xs">
        <div className="vigo-container flex items-center justify-center gap-2">
          <span>✨ FREE DELIVERY ON ORDERS OVER ₹499</span>
          <span className="text-gray-500">•</span>
          <span>CASH ON DELIVERY & INSTANT UPI AVAILABLE</span>
        </div>
      </div>

      {/* Main Header */}
      <header className="border-b border-gray-100 bg-white/95 backdrop-blur-md shadow-xs transition-all">
        <div className="vigo-container flex h-16 items-center justify-between">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-gray-700 md:hidden hover:text-black"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          {/* Clean Brand Logo */}
          <Link href="/" className="flex items-center gap-2">
            <span className="text-xl font-black tracking-[0.25em] text-gray-950 uppercase sm:text-2xl">
              V I G O
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold tracking-wide text-gray-600">
            <Link href="/" className="transition hover:text-gray-950">
              Shop All
            </Link>
            <Link href="/?category=sunglasses" className="transition hover:text-gray-950">
              Sunglasses
            </Link>
            <Link href="/?category=watches" className="transition hover:text-gray-950">
              Watches
            </Link>
            <Link href="/?category=electronics" className="transition hover:text-gray-950">
              Electronics
            </Link>
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-3 sm:gap-4">
            {whatsappNumber && (
              <Link
                href={`https://wa.me/${whatsappNumber}?text=Hi%20Vigo%20Store!%20I%20have%20a%20question%20about%20your%20products.`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-200 transition hover:bg-emerald-100"
              >
                <MessageSquare className="h-3.5 w-3.5 fill-current" />
                <span>WhatsApp</span>
              </Link>
            )}

            <Link
              href="/checkout"
              className="flex items-center gap-1.5 rounded-full bg-gray-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-black shadow-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Checkout</span>
            </Link>

            <Link
              href="/admin"
              className="hidden sm:inline-flex text-[11px] font-bold text-gray-400 hover:text-gray-900 border border-gray-200 rounded-lg px-2.5 py-1 transition"
            >
              Admin
            </Link>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-gray-100 bg-white p-4 md:hidden shadow-lg space-y-3 text-sm font-semibold text-gray-800">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 border-b border-gray-50"
            >
              Shop All Products
            </Link>
            <Link
              href="/?category=sunglasses"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 border-b border-gray-50"
            >
              Sunglasses Collection
            </Link>
            <Link
              href="/?category=watches"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 border-b border-gray-50"
            >
              Luxury Watches
            </Link>
            <Link
              href="/?category=electronics"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 border-b border-gray-50"
            >
              Gadgets & Lighting
            </Link>
            <div className="pt-2 flex justify-between items-center text-xs text-gray-500">
              <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="text-gray-900 font-bold">
                Admin Portal →
              </Link>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

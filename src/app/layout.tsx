/* ===================================================================
   Root Layout — VIGO STORE
   Clean, premium e-commerce storefront.
   =================================================================== */

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VIGO STORE — Curated Lifestyle, Watches & Accessories',
  description:
    'Discover curated premium accessories, polarized sunglasses, luxury watches, and smart gadgets. Fast express delivery and Cash on Delivery across India.',
  keywords: ['vigo store', 'online shopping', 'sunglasses', 'watches', 'lifestyle', 'india', 'ecommerce'],
  openGraph: {
    title: 'VIGO STORE — Curated Lifestyle & Accessories',
    description: 'Shop premium drops at honest prices with fast nationwide shipping.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#fafafc] font-sans text-gray-900 antialiased selection:bg-gray-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}

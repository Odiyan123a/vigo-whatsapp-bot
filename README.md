# 🚀 VIGO STORE — Autonomous WhatsApp AI E-Commerce & SaaS Management Platform

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-green?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38bdf8?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Baileys](https://img.shields.io/badge/WhatsApp-Baileys_v7-25D366?style=for-the-badge&logo=whatsapp)](https://github.com/WhiskeySockets/Baileys)
[![Groq AI](https://img.shields.io/badge/AI-Groq_GPT_OSS_120B-f55036?style=for-the-badge)](https://groq.com/)

> **A complete, enterprise-grade, turn-key e-commerce platform featuring an autonomous 24/7 WhatsApp AI Sales Agent, live dynamic catalog synchronization, locked-amount UPI QR generation, automated UTR receipt verification, Meesho product scraper, and a sleek SaaS administrative control center.**

---

## 🌟 Executive Overview

VIGO STORE is designed for direct-to-consumer (D2C) brands, drop-shippers, and digital retail businesses looking to automate sales, customer support, and order processing entirely through **WhatsApp** and a **Central Admin SaaS Dashboard**.

Unlike traditional e-commerce stores where customers abandon carts on complex web forms, VIGO STORE sells directly inside the customer's native WhatsApp chat while keeping all orders, inventory, and payments synchronized with a centralized Postgres database in real time.

---

## ⚡ Key Platform Capabilities

### 1. 🤖 Autonomous 24/7 WhatsApp Sales AI Agent
- **Conversational Sales Closing**: Built with Groq LLM (`openai/gpt-oss-120b`), trained exclusively on your live store inventory, pricing, and policies.
- **Real HD Product Photos**: When a customer asks *"Show me a picture"* or *"Photo dikhao"*, the bot fetches and delivers the real high-res product photo directly into the WhatsApp thread.
- **Dynamic Locked-Amount UPI QR Codes**: Generates NPCI-compliant UPI payment QR codes (`upi://pay?pa=...&am=...`) with the exact order total locked. Customers cannot alter the amount in Google Pay, PhonePe, Paytm, or FamPay.
- **Automated Payment & UTR Verification**:
  - Customers upload payment screenshots or reply with their 12-digit UPI Reference Number (UTR).
  - Screenshots are automatically saved to Supabase Storage (`payment-proofs`).
  - UTR numbers are checked against database records to prevent duplicate submissions or fraudulent receipts.
  - Automatically marks orders as **Paid** and moves them to **Confirmed** in the Admin Dashboard.
- **Conversational Address Memory**: Extracts customer name, address, city, and 6-digit PIN code using natural language processing. Never asks a returning customer to repeat their delivery address.
- **Strict Brand Guardrail**: Politely declines off-topic queries (jokes, trivia, coding, personal chatter) and refocuses customers on products and checkout.

### 2. 🧠 Master Admin AI Copilot
- **Live Autonomous Store Control**: Integrated directly into the Admin Dashboard (`/admin/copilot`).
- **Meesho / E-Commerce Scraper**: Paste any Meesho, Amazon, or Flipkart product URL. The AI inspects the URL, extracts images, title, specifications, and strike-through MRP, and adds it to the catalog immediately.
- **WhatsApp Policy Commander**: Command the WhatsApp AI bot in plain English (e.g. *"Set delivery fee to ₹40"*, *"Offer an instant ₹50 discount to anyone asking today"*). WhatsApp AI syncs and begins enforcing the new directive in under 5 seconds!

### 3. ⚡ 1-Click Phone Number Pairing (No Camera Required)
- Features native WhatsApp companion pairing code support.
- Enter your 10-digit WhatsApp phone number on the web gateway to generate an official 8-character pairing code (e.g. `ABCD-1234`).
- Enter the code in WhatsApp ➔ **Linked Devices** ➔ **Link with phone number instead** to link in 2 seconds without scanning QR codes.

### 4. 🛡️ Enterprise Security & 24/7 Continuity
- **Zero Session Drops**: Multi-Device state auto-synchronizes rotated cryptographic ratchet keys directly to Supabase storage.
- **Brute-Force Login Protection**: Sliding-window rate limiting on the admin login endpoint prevents automated password guessing.
- **Anti-Sleep Daemon**: Internal 3-minute keepalive loop and external GitHub Actions cron keep cloud instances awake around the clock.
- **Row-Level Security (RLS)**: PostgreSQL database policies strictly protect customers, orders, and payments.

---

## 🏗️ Architecture & Technology Stack

```mermaid
graph TD
    Cust[Customer on WhatsApp] <--> |WebSocket| WABot[WhatsApp Engine / Baileys Gateway\nNode.js on Render]
    WABot <--> |LLM Inference| Groq[Groq AI / GPT-OSS 120B]
    WABot <--> |Realtime Key Sync & Orders| Supa[(Supabase PostgreSQL Database)]
    Admin[Store Owner / Admin] <--> |HTTPS| Vercel[Admin SaaS Dashboard\nNext.js 14 on Vercel]
    Vercel <--> |Scraper / Copilot API| AdminCopilot[Admin AI Commander]
    AdminCopilot <--> |Catalog & Directives| Supa
    WABot -. 5s Live Cache .-> Vercel
```

| Layer | Component | Description |
|:---|:---|:---|
| **Frontend & APIs** | Next.js 14.2 (App Router) | High-performance dashboard, server actions, and REST APIs |
| **Language** | TypeScript (Strict Mode) | Full-stack end-to-end type safety |
| **Styling** | Tailwind CSS + Lucide Icons | Clean, responsive dark-mode dashboard |
| **Database & Storage** | Supabase (PostgreSQL 15) | Relational database, Storage buckets, and RLS policies |
| **WhatsApp Gateway** | `@whiskeysockets/baileys` v7 | Official WhatsApp Multi-Device WebSocket protocol |
| **Conversational AI** | Groq AI SDK (`gpt-oss-120b`) | Ultra-fast low-latency inference (~200ms) |
| **Admin AI Copilot** | Function-Calling Agent | Autonomous tool execution, web scraper, settings manager |
| **Payments** | Dynamic NPCI UPI QR | Direct UPI to merchant account (0% transaction fee) |

---

## 🛠️ Step-by-Step Setup Guide

Follow this guide to deploy your own instance in under 15 minutes.

### Prerequisites
- Node.js `20.x` or later installed
- A free [Supabase](https://supabase.com) account
- A free [Vercel](https://vercel.com) account
- A free [Render](https://render.com) account
- A free [Groq Cloud](https://console.groq.com) API key (free tier includes 14,400 requests/day)
- A WhatsApp number (personal or WhatsApp Business)

---

### Step 1: Clone & Install Dependencies

```bash
git clone https://github.com/Odiyan123a/vigo-whatsapp-bot.git
cd vigo-whatsapp-bot
npm install
# or if using pnpm:
pnpm install
```

---

### Step 2: Supabase Database Setup

1. Create a new project in [Supabase](https://database.new).
2. Go to the **SQL Editor** in your Supabase dashboard.
3. Open [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) from this repository, paste the entire SQL code, and click **Run**.
4. Create a public Storage bucket:
   - Go to **Storage** ➔ **New Bucket**.
   - Name: `payment-proofs`.
   - Toggle **Public bucket** to `ON`.
   - Click **Save**.
5. Retrieve your API Keys from **Project Settings ➔ API**:
   - `Project URL`
   - `anon public` key
   - `service_role secret` key

---

### Step 3: Configure Environment Variables

Create `.env.local` in your project root by copying `.env.example`:

```bash
cp .env.example .env.local
```

Fill in your configuration:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# AI Configuration (Groq Cloud)
GROQ_API_KEY=***REMOVED_GROQ_KEY***

# Store Information & Direct UPI Payment
NEXT_PUBLIC_STORE_NAME="My Brand Store"
MERCHANT_UPI_ID=yourname@upi
MERCHANT_UPI_NAME="Your Business Name"
NEXT_PUBLIC_SHIPPING_FEE=40
NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD=999

# Deployment URLs
VERCEL_API_URL=https://your-admin-dashboard.vercel.app
NEXT_PUBLIC_APP_URL=https://your-admin-dashboard.vercel.app
RENDER_EXTERNAL_URL=https://your-whatsapp-bot.onrender.com
```

---

### Step 4: Deploy the Admin Dashboard to Vercel

1. Push your repository to your private GitHub account.
2. Go to [Vercel](https://vercel.com/new) and import your repository.
3. In **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GROQ_API_KEY`
4. Click **Deploy**.
5. Once deployed, note down your production domain (e.g. `https://your-store.vercel.app`).

---

### Step 5: Deploy the WhatsApp Gateway to Render (24/7)

1. Go to [Render Dashboard](https://dashboard.render.com/) ➔ **New Web Service**.
2. Connect your GitHub repository.
3. Set the following settings:
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `node scripts/whatsapp-web-bridge.mjs`
   - **Plan:** `Free`
4. In **Environment Variables**, add:
   - `SUPABASE_SERVICE_ROLE_KEY` = *(your Supabase service role secret)*
   - `NEXT_PUBLIC_SUPABASE_URL` = *(your Supabase URL)*
   - `GROQ_API_KEY` = *(your Groq key)*
   - `VERCEL_API_URL` = *(your Vercel URL from Step 4)*
   - `RENDER_EXTERNAL_URL` = *(your Render service URL)*
   - `PORT` = `3001`
5. Click **Create Web Service**.

---

### Step 6: Link WhatsApp in 5 Seconds

1. Once your Render service is live, visit `https://your-whatsapp-bot.onrender.com`.
2. Enter your WhatsApp phone number with country code (e.g. `***REMOVED_PHONE_NUMBER***`) and click **"Get Code"**.
3. On your phone:
   - Open **WhatsApp**.
   - Tap **Settings** (or **Three dots ⋮**) ➔ **Linked Devices** ➔ **Link a device**.
   - Tap **"Link with phone number instead"**.
   - Type the 8-character code shown on your screen (e.g. `ABCD-1234`).
4. **Done!** The status will immediately turn `🟢 ONLINE & ACTIVE`.
5. The session automatically backs up to Supabase and will stay alive 24/7.

---

## 📱 Admin Dashboard Tour

Access your admin control center at `/admin` (Default credentials: `admin` / `admin`):

- **`/admin`**: Real-time sales overview, pending orders, revenue charts, and quick actions.
- **`/admin/products`**: Add products manually, upload pictures, set MRP and selling price, and control inventory.
- **`/admin/meesho` & `/admin/copilot`**: Paste product links from Meesho/Amazon/Flipkart to scrape specs, pricing, and images in one click.
- **`/admin/orders`**: View customer delivery addresses, verified payment screenshots, and tracking numbers.
- **`/admin/settings`**: Change delivery fee, free delivery cutoff, UPI ID, or WhatsApp promotional directives with instant 5-second cloud sync.
- **`/admin/whatsapp`**: Monitor device link health, inspect real-time connection status, and activate **Manual Human Takeover Mode** for individual customers.

---

## 💼 White-Label & Commercial Licensing

This codebase is structured for easy white-label resale to clients:
- **Zero Third-Party Bot Subscription Costs**: Runs without Twilio, WATI, or AISensy monthly subscription fees.
- **0% Transaction Fees**: Payments go directly to the merchant's personal or business UPI ID.
- **Custom Branding**: Edit `store_name`, logo, and theme colors in [`src/lib/constants.ts`](./src/lib/constants.ts) to rebrand completely.

---

## 📄 License & Terms

Private & Proprietary. All rights reserved. Can be packaged and licensed for commercial e-commerce client deployments.

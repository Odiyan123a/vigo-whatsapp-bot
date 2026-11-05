# 💼 Commercial Deployment & Client Hand-off Guide

This guide is designed for developers, agencies, and entrepreneurs who want to **sell or white-label VIGO STORE** to clients, local business owners, and e-commerce stores.

---

## 💰 How to Package & Sell This Service

### Recommended Business Models
1. **One-Time Setup Fee ($100 – $400 / ₹8,000 – ₹30,000)**:
   - Deliver a fully branded WhatsApp sales AI bot connected to their phone number.
   - Hand over their private Admin Dashboard with their products, custom prices, and UPI payment details.
2. **Monthly Retainer ($25 – $80 / ₹2,000 – ₹6,000 per month)**:
   - Provide hosting management, inventory updates, and AI directive modifications.
3. **Commission on Sales**:
   - Offer the system for free or low cost, and take a 2% – 5% commission on WhatsApp orders verified through the dashboard.

---

## 🎨 5-Minute White-Label Rebranding Checklist

When setting up a new client, customize these 4 items:

### 1. Store Name & Branding
In `.env.local` or directly in the Admin Dashboard at `/admin/settings`:
- **Store Name:** Set to the client's business name (e.g. `"Rohan Electronics"`).
- **Default Delivery Fee:** Configure their standard shipping charge (e.g. `₹40`).
- **Free Delivery Cutoff:** Set order threshold for free shipping (e.g. `₹999`).

### 2. Client Payment UPI
In `/admin/settings` or `.env.local`:
- **Merchant UPI ID:** Enter the client's GPay, PhonePe, or BHIM UPI ID (e.g. `clientname@okhdfcbank`).
- **Beneficiary Name:** Client's registered bank or business name.
- *All dynamic QR codes generated in WhatsApp will now pay directly into the client's bank account with zero platform fees!*

### 3. Catalog & Products
- Use `/admin/products/new` to upload client products with high-resolution photos.
- Or use `/admin/meesho` / `/admin/copilot` to paste product links from Meesho, Amazon, or suppliers to populate title, descriptions, specs, and photos automatically.

### 4. Client WhatsApp Number Hand-off
You can connect the client's WhatsApp in two simple ways without needing physical access to their phone:
1. Send them the link to your Render gateway: `https://your-client-bot.onrender.com`.
2. Ask them to enter their phone number and click **"Get Code"**.
3. Tell them to open **WhatsApp ➔ Settings ➔ Linked Devices ➔ Link with phone number instead** and type the 8-character code.
4. **Done!** Their phone is now linked, and their customers get instant automated AI replies 24/7.

---

## 🛡️ Important Safety & Best Practices for Clients

1. **Meta Anti-Spam Policy**:
   - The bot is an **inbound-only** sales assistant (it only replies to customers who initiate contact). It never sends unsolicited spam messages, making it compliant with WhatsApp usage policies.
2. **Human Takeover Mode**:
   - If a customer requests a live human or complex support, the bot notifies the manager and pauses automated AI replies for that specific phone number. The client can manage this in `/admin/whatsapp`.
3. **Session Stability**:
   - The client does not need to keep WhatsApp open or leave their computer running. As long as their phone connects to the internet once every 14 days, the companion link remains permanently active.

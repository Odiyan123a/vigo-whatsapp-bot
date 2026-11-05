/* ===================================================================
   VIGO STORE — Meesho Dropshipping Automation Engine
   Automates order fulfillment, reseller margin calculation,
   customer shipping address formatting & Meesho tracking synchronization.
   =================================================================== */

import type { Order, Customer, Product } from '@/types';

export interface MeeshoFulfillmentItem {
  orderId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  productName: string;
  productSku?: string | null;
  meeshoProductId?: string | null;
  quantity: number;
  meeshoBaseCost: number;
  customerSellingPrice: number;
  netMargin: number;
  paymentMethod: 'cod' | 'upi';
}

/**
 * Formats full customer delivery details ready for 1-click paste into Meesho app / web checkout
 */
export function formatMeeshoClipboardAddress(
  order: Order,
  customer?: Customer,
  product?: Product
): string {
  const custName = customer?.name || order.customer?.name || 'Customer';
  const custPhone = customer?.phone || order.customer?.phone || '';
  const custAddress = customer?.address || order.customer?.address || '';
  const custCity = customer?.city || order.customer?.city || '';
  const custState = customer?.state || order.customer?.state || '';
  const custPincode = customer?.pincode || order.customer?.pincode || '';

  const sellingPrice = order.total;
  const baseCost = product?.meesho_base_cost || 0;
  const margin = Math.max(0, sellingPrice - baseCost);

  return (
    `📦 *MEESHO RESELLER ORDER DETAILS*\n` +
    `-----------------------------------\n` +
    `👤 Customer: ${custName}\n` +
    `📞 Phone: ${custPhone}\n` +
    `📍 Address: ${custAddress}\n` +
    `🏙️ City: ${custCity}\n` +
    `🗺️ State: ${custState}\n` +
    `📮 Pincode: ${custPincode}\n\n` +
    `🏷️ Product: ${product?.name || 'Item'}\n` +
    `🆔 Meesho Code/ID: ${product?.meesho_product_id || 'N/A'}\n` +
    `💰 Cash to Collect (Customer Price): ₹${sellingPrice}\n` +
    `🏷️ Meesho Supplier Cost: ₹${baseCost}\n` +
    `💵 Your Net Profit Margin: ₹${margin}\n` +
    `🚚 Payment Mode: ${order.payment_method === 'cod' ? 'Cash on Delivery (Add Margin)' : 'Prepaid (Already collected via UPI)'}`
  );
}

/**
 * Generate CSV data for bulk Meesho dropshipping order placement
 */
export function generateMeeshoBulkCsv(orders: Order[]): string {
  const headers = [
    'Order_ID',
    'Customer_Name',
    'Customer_Phone',
    'Address',
    'City',
    'State',
    'Pincode',
    'Product_Name',
    'Meesho_Product_ID',
    'Quantity',
    'Customer_Price_INR',
    'Payment_Method',
    'Order_Date',
  ];

  const rows = orders.map((o) => {
    const cust = o.customer;
    const item = o.order_items?.[0];
    const prod = item?.product;

    return [
      `"${o.id.slice(0, 8)}"`,
      `"${(cust?.name || '').replace(/"/g, '""')}"`,
      `"${cust?.phone || ''}"`,
      `"${(cust?.address || '').replace(/"/g, '""')}"`,
      `"${cust?.city || ''}"`,
      `"${cust?.state || ''}"`,
      `"${cust?.pincode || ''}"`,
      `"${(prod?.name || 'Item').replace(/"/g, '""')}"`,
      `"${prod?.meesho_product_id || ''}"`,
      item?.qty || 1,
      o.total,
      o.payment_method.toUpperCase(),
      new Date(o.created_at).toLocaleDateString('en-IN'),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

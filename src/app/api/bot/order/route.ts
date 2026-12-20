/* ===================================================================
   API — /api/bot/order
   Direct bridge for WhatsApp AI bot to create & confirm customer orders
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const admin = createAdminClient();
    const body = await request.json();

    const {
      customer_name,
      customer_phone,
      product_name,
      quantity = 1,
      delivery_address,
      delivery_city,
      delivery_state,
      delivery_pincode,
      payment_method = 'upi',
      payment_status = 'pending',
      notes = '',
    } = body;

    // 1. Fetch products from database
    const { data: products, error: pErr } = await admin
      .from('products')
      .select('*');

    if (pErr || !products || products.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch products' },
        { status: 500 }
      );
    }

    // Match product by name / keyword
    const searchTarget = (product_name || '').toLowerCase();
    const matchedProduct =
      products.find(
        (p) =>
          p.name.toLowerCase().includes(searchTarget) ||
          searchTarget.includes(p.name.toLowerCase())
      ) ||
      products.find(
        (p) =>
          (searchTarget.includes('watch') && p.name.toLowerCase().includes('watch')) ||
          (searchTarget.includes('earbud') && p.name.toLowerCase().includes('earbud')) ||
          (searchTarget.includes('sunglass') && p.name.toLowerCase().includes('sunglass')) ||
          (searchTarget.includes('lamp') && p.name.toLowerCase().includes('lamp'))
      ) ||
      products[0];

    // 2. Normalize customer phone (10 digits)
    const rawDigits = (customer_phone || '').replace(/\D/g, '');
    const cleanPhone = rawDigits.slice(-10);
    if (!cleanPhone) {
      return NextResponse.json(
        { success: false, error: 'A valid customer phone number is required' },
        { status: 400 }
      );
    }

    // 3. Look up or create customer
    let { data: existingCustomers } = await admin
      .from('customers')
      .select('*')
      .ilike('phone', `%${cleanPhone}%`)
      .limit(1);

    let customer = existingCustomers?.[0];

    if (!customer) {
      const { data: newCust, error: cErr } = await admin
        .from('customers')
        .insert({
          name: customer_name || 'WhatsApp Customer',
          phone: cleanPhone,
          address: delivery_address || 'Address pending',
          city: delivery_city || 'City pending',
          state: delivery_state || 'State pending',
          pincode: delivery_pincode || null,
          whatsapp_chat_id: cleanPhone,
        })
        .select()
        .single();

      if (cErr) {
        console.error('Error creating customer:', cErr);
        // Fallback: fetch any existing customer
        const { data: anyCust } = await admin.from('customers').select('*').limit(1).single();
        customer = anyCust;
      } else {
        customer = newCust;
      }
    }

    if (!customer) {
      return NextResponse.json(
        { success: false, error: 'Could not resolve customer record' },
        { status: 500 }
      );
    }

    // 4. Calculate prices & shipping
    const qty = Math.max(1, Number(quantity) || 1);
    const subtotal = matchedProduct.price * qty;

    // Fetch store settings for shipping fee, free shipping threshold & COD fee
    const { data: shipSet } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', 'shipping_fee')
      .single();

    const { data: freeShipSet } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', 'free_shipping_threshold')
      .single();

    const { data: codSet } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', 'cod_fee')
      .single();

    const isCod = (payment_method || '').toLowerCase() === 'cod';
    const shippingFeeBase = shipSet?.value ? parseFloat(shipSet.value) : 40;
    const freeThreshold = freeShipSet?.value ? parseFloat(freeShipSet.value) : 999;
    const codFeeBase = isCod ? (codSet?.value ? parseFloat(codSet.value) : 49) : 0;
    const shippingFee = subtotal >= freeThreshold ? 0 : shippingFeeBase;
    const total = subtotal + shippingFee + codFeeBase;

    // Build clear audit notes for COD / payment
    const feeNote = isCod && codFeeBase > 0 ? ` [COD Fee: ₹${codFeeBase}]` : '';
    const finalNotes = (notes || 'Created via WhatsApp AI Bot') + feeNote;

    // 5. Create Order
    const { data: order, error: oErr } = await admin
      .from('orders')
      .insert({
        customer_id: customer.id,
        status: isCod ? 'pending' : (payment_status === 'paid' ? 'confirmed' : 'pending'),
        subtotal,
        shipping_fee: shippingFee,
        total,
        payment_method: isCod ? 'cod' : (payment_method || 'upi'),
        payment_status: isCod ? 'pending' : (payment_status || 'pending'),
        delivery_address: delivery_address || customer.address || 'Address pending',
        delivery_city: delivery_city || customer.city || 'City pending',
        delivery_state: delivery_state || customer.state || 'State pending',
        delivery_pincode: delivery_pincode || customer.pincode || null,
        notes: finalNotes,
      })
      .select()
      .single();

    if (oErr || !order) {
      console.error('Error creating order:', oErr);
      return NextResponse.json(
        { success: false, error: oErr?.message || 'Failed to create order' },
        { status: 500 }
      );
    }

    // 6. Create Order Item
    await admin.from('order_items').insert({
      order_id: order.id,
      product_id: matchedProduct.id,
      product_name: matchedProduct.name,
      product_price: matchedProduct.price,
      quantity: qty,
      total: subtotal,
    });

    // 7. Decrement stock
    if (matchedProduct.stock_qty > 0) {
      await admin
        .from('products')
        .update({ stock_qty: Math.max(0, matchedProduct.stock_qty - qty) })
        .eq('id', matchedProduct.id);
    }

    return NextResponse.json({
      success: true,
      data: {
        order_id: order.id,
        order_number: order.id.slice(0, 8).toUpperCase(),
        total,
        status: order.status,
        payment_status: order.payment_status,
        customer_name: customer.name,
        product: matchedProduct.name,
      },
    });
  } catch (error: any) {
    console.error('Bot order error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

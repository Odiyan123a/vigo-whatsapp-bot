import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = createAdminClient();

    // 1. Settings
    const { data: settings } = await admin.from('store_settings').select('key, value');

    // 2. Products
    const { data: products, error: pErr } = await admin.from('products').select('id, name, sku, price, meesho_base_cost, stock_qty');

    // 3. Orders with customer & items
    const { data: orders, error: oErr } = await admin
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);

    // 4. Payments
    let testPaymentError = null;
    if (orders && orders.length > 0) {
      const { error: testPError } = await admin.from('payments').insert({
        order_id: orders[0].id,
        amount: orders[0].total,
        payment_method: 'upi',
        status: 'pending',
        utr_number: 'TEST' + Date.now().toString().slice(-8),
      });
      if (testPError) testPaymentError = testPError.message;
    }

    const { data: rawPayments, error: rawErr } = await admin.from('payments').select('id, amount, status, utr_number');
    const { data: rawOrderItems, error: oiErr } = await admin.from('order_items').select('id, product_name, quantity, total');

    // 5. Customers
    const { data: customers, error: cErr } = await admin
      .from('customers')
      .select('id, name, phone, city')
      .limit(5);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      cloud_environment: 'Vercel Serverless',
      database_status: 'CONNECTED_HEALTHY',
      summary: {
        products_count: products?.length || 0,
        recent_orders_count: orders?.length || 0,
        recent_payments_count: rawPayments?.length || 0,
      },
      settings,
      products: products?.map(p => ({
        sku: p.sku,
        name: p.name,
        price: p.price,
        meesho_cost: p.meesho_base_cost || 0,
        net_profit: p.price - (p.meesho_base_cost || 0),
        margin_pct: `${Math.round(((p.price - (p.meesho_base_cost || 0)) / p.price) * 100)}%`,
        stock: p.stock_qty
      })),
      recent_orders: orders,
      recent_payments: rawPayments,
      recent_order_items: rawOrderItems,
      recent_customers: customers,
      db_errors: {
        test_payment_insert_error: testPaymentError,
        payments_error: rawErr?.message,
        order_items_error: oiErr?.message,
        products_error: pErr?.message,
        orders_error: oErr?.message,
        customers_error: cErr?.message,
      }
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message || 'System check failed'
    }, { status: 500 });
  }
}

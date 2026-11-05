import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const envText = fs.readFileSync('.env.local', 'utf-8');
const env = {};
envText.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value.trim();
  }
});

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function inspect() {
  const { data: o } = await supabase.from('orders').select('*').limit(1);
  const { data: oi } = await supabase.from('order_items').select('*').limit(1);
  const { data: c } = await supabase.from('customers').select('*').limit(1);
  console.log('ORDER COLS:', o?.[0] ? Object.keys(o[0]) : 'None');
  console.log('ORDER_ITEMS COLS:', oi?.[0] ? Object.keys(oi[0]) : 'None');
  console.log('CUSTOMERS COLS:', c?.[0] ? Object.keys(c[0]) : 'None');
  console.log('SAMPLE CUSTOMER:', c?.[0]);
  console.log('SAMPLE ORDER ITEM:', oi?.[0]);
  process.exit(0);
}

inspect().catch(err => {
  console.error(err);
  process.exit(1);
});

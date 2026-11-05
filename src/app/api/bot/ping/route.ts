import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const res = await fetch('https://vigo-whatsapp-bot.onrender.com', {
      cache: 'no-store',
      headers: { 'User-Agent': 'Vigo-24-7-KeepAlive-Ping' }
    });
    const status = res.status;
    return NextResponse.json({
      success: true,
      service: 'vigo-whatsapp-bot',
      render_status: status,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}

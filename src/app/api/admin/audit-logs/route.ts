/* ===================================================================
   API — /api/admin/audit-logs
   GET : List audit logs (admin only, with filters and pagination)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ApiResponse, AuditLog, PaginatedResponse } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { searchParams } = request.nextUrl;
    const table = searchParams.get('table');
    const recordId = searchParams.get('record_id');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const perPage = Math.min(100, Math.max(1, parseInt(searchParams.get('per_page') || '50', 10)));

    // Calculate range for pagination
    const from = (page - 1) * perPage;
    const to = from + perPage - 1;

    let query = admin
      .from('audit_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (table) {
      query = query.eq('table_name', table);
    }

    if (recordId) {
      query = query.eq('record_id', recordId);
    }

    const { data, error, count } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    const response: PaginatedResponse<AuditLog> = {
      success: true,
      data: (data || []) as AuditLog[],
      total: count || 0,
      page,
      per_page: perPage,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/admin/audit-logs error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verifyToken, getAuthToken } from '@/lib/auth';

interface Payment {
  id: number;
  phone_number: string;
  amount: number;
  mpesa_receipt: string | null;
  mpesa_checkout_id: string | null;
  status: string;
  package_id: number;
  user_id: number | null;
  transaction_id: string;
  created_at: Date;
  updated_at: Date;
}

// GET /api/admin/payments - Get all payments
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const token = getAuthToken(request);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }
    
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const per_page = parseInt(searchParams.get('per_page') || '20');
    const status = searchParams.get('status');
    
    let sql = 'SELECT * FROM payments';
    let countSql = 'SELECT COUNT(*) as total FROM payments';
    const params: unknown[] = [];
    
    if (status) {
      sql += ' WHERE status = ?';
      countSql += ' WHERE status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    const countParams = status ? [status] : [];
    countSql = status ? countSql : countSql;
    
    params.push(per_page, (page - 1) * per_page);
    
    const payments = await query<Payment[]>(sql, params);
    
    let countResult;
    if (status) {
      countResult = await query<{ total: number }[]>(countSql, [status]);
    } else {
      countResult = await query<{ total: number }[]>(countSql);
    }
    const total = countResult[0]?.total || 0;
    
    // Get package names
    const paymentsWithPackages = await Promise.all(
      payments.map(async (payment) => {
        let packageName = null;
        if (payment.package_id) {
          const packages = await query<{ name: string }[]>(
            'SELECT name FROM packages WHERE id = ?',
            [payment.package_id]
          );
          packageName = packages[0]?.name || null;
        }
        
        return {
          id: payment.id,
          phone_number: payment.phone_number,
          amount: Number(payment.amount),
          mpesa_receipt: payment.mpesa_receipt,
          mpesa_checkout_id: payment.mpesa_checkout_id,
          status: payment.status,
          package_id: payment.package_id,
          user_id: payment.user_id,
          transaction_id: payment.transaction_id,
          package: packageName ? { name: packageName } : null,
          created_at: payment.created_at,
          updated_at: payment.updated_at
        };
      })
    );
    
    return NextResponse.json({
      payments: paymentsWithPackages,
      total,
      page,
      pages: Math.ceil(total / per_page)
    }), { status: 200 };
  } catch (error) {
    console.error('Error fetching payments:', error);
    return NextResponse.json({ error: 'Failed to fetch payments' }, { status: 500 });
  }
}

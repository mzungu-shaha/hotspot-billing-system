import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verifyToken, getAuthToken } from '@/lib/auth';

interface User {
  id: number;
  phone_number: string;
  mikrotik_username: string;
  package_id: number | null;
  is_active: number;
  expiry_time: Date | null;
  created_at: Date;
}

interface Payment {
  id: number;
  phone_number: string;
  amount: number;
  status: string;
  package_id: number;
  transaction_id: string;
  created_at: Date;
  mpesa_receipt: string | null;
}

// GET /api/admin/dashboard - Get dashboard metrics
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
    
    // Total users
    const usersResult = await query<{ count: number }[]>('SELECT COUNT(*) as count FROM users');
    const total_users = usersResult[0]?.count || 0;
    
    // Active sessions (users with valid expiry)
    const activeUsersResult = await query<{ count: number }[]>(
      "SELECT COUNT(*) as count FROM users WHERE is_active = 1 AND expiry_time > NOW()"
    );
    const active_sessions = activeUsersResult[0]?.count || 0;
    
    // Today's revenue
    const dailyRevenueResult = await query<{ total: number }[]>(
      "SELECT SUM(amount) as total FROM payments WHERE status = 'completed' AND DATE(created_at) = CURDATE()"
    );
    const daily_revenue = Number(dailyRevenueResult[0]?.total || 0);
    
    // Monthly revenue
    const monthlyRevenueResult = await query<{ total: number }[]>(
      "SELECT SUM(amount) as total FROM payments WHERE status = 'completed' AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())"
    );
    const monthly_revenue = Number(monthlyRevenueResult[0]?.total || 0);
    
    // Total revenue
    const totalRevenueResult = await query<{ total: number }[]>(
      "SELECT SUM(amount) as total FROM payments WHERE status = 'completed'"
    );
    const total_revenue = Number(totalRevenueResult[0]?.total || 0);
    
    // Recent payments
    const recentPayments = await query<Payment[]>(
      "SELECT * FROM payments WHERE status = 'completed' ORDER BY created_at DESC LIMIT 10"
    );
    
    return NextResponse.json({
      total_users,
      active_sessions,
      daily_revenue,
      monthly_revenue,
      total_revenue,
      recent_payments: recentPayments.map(p => ({
        id: p.id,
        phone_number: p.phone_number,
        amount: Number(p.amount),
        status: p.status,
        package_id: p.package_id,
        transaction_id: p.transaction_id,
        mpesa_receipt: p.mpesa_receipt,
        created_at: p.created_at
      }))},
      { status: 200 }
    );
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 });
  }
}

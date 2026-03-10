import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verifyToken, getAuthToken } from '@/lib/auth';

interface User {
  id: number;
  phone_number: string;
  mac_address: string | null;
  mikrotik_username: string;
  mikrotik_password: string;
  package_id: number | null;
  login_time: Date | null;
  expiry_time: Date | null;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

// GET /api/admin/users - Get all users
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
    const active_only = searchParams.get('active_only') === 'true';
    
    let sql = 'SELECT * FROM users';
    let countSql = 'SELECT COUNT(*) as total FROM users';
    const params: unknown[] = [];
    
    if (active_only) {
      sql += ' WHERE is_active = 1 AND expiry_time > NOW()';
      countSql += ' WHERE is_active = 1 AND expiry_time > NOW()';
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(per_page, (page - 1) * per_page);
    
    const users = await query<User[]>(sql, params);
    const countResult = await query<{ total: number }[]>(countSql);
    const total = countResult[0]?.total || 0;
    
    // Get package names
    const usersWithPackages = await Promise.all(
      users.map(async (user) => {
        let packageName = null;
        if (user.package_id) {
          const packages = await query<{ name: string }[]>(
            'SELECT name FROM packages WHERE id = ?',
            [user.package_id]
          );
          packageName = packages[0]?.name || null;
        }
        
        return {
          id: user.id,
          phone_number: user.phone_number,
          mac_address: user.mac_address,
          mikrotik_username: user.mikrotik_username,
          login_time: user.login_time,
          expiry_time: user.expiry_time,
          is_active: Boolean(user.is_active),
          package: packageName ? { name: packageName } : null,
          created_at: user.created_at
        };
      })
    );
    
    return NextResponse.json({
      users: usersWithPackages,
      total,
      page,
      pages: Math.ceil(total / per_page)
    }), { status: 200 };
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

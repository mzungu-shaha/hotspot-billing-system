import { NextRequest, NextResponse } from 'next/server';
import { initDatabase } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { query } from '@/lib/db';

interface Admin {
  id: number;
  username: string;
}

export async function POST(request: NextRequest) {
  try {
    // Initialize database tables
    await initDatabase();
    
    // Check if admin exists
    const admins = await query<Admin[]>('SELECT id FROM admins LIMIT 1');
    
    if (admins.length === 0) {
      // Create default admin
      const defaultPassword = process.env.ADMIN_PASSWORD || 'admin123';
      const passwordHash = await hashPassword(defaultPassword);
      
      await query(
        'INSERT INTO admins (username, password_hash, email, is_superadmin) VALUES (?, ?, ?, ?)',
        ['admin', passwordHash, 'admin@example.com', 1]
      );
      
      console.log('Default admin created: admin /', defaultPassword);
    }
    
    // Create default packages
    const defaultPackages = [
      { name: '1 Hour', description: '1 hour of internet access', price: 10, duration_minutes: 60, mikrotik_profile: 'default' },
      { name: 'Daily', description: '24 hours of internet access', price: 50, duration_minutes: 1440, mikrotik_profile: 'default' },
      { name: 'Weekly', description: '7 days of internet access', price: 200, duration_minutes: 10080, mikrotik_profile: 'default' },
      { name: 'Monthly', description: '30 days of internet access', price: 600, duration_minutes: 43200, mikrotik_profile: 'default' }
    ];
    
    for (const pkg of defaultPackages) {
      const existing = await query<{ id: number }[]>(
        'SELECT id FROM packages WHERE name = ?',
        [pkg.name]
      );
      
      if (existing.length === 0) {
        await query(
          'INSERT INTO packages (name, description, price, duration_minutes, mikrotik_profile) VALUES (?, ?, ?, ?, ?)',
          [pkg.name, pkg.description, pkg.price, pkg.duration_minutes, pkg.mikrotik_profile]
        );
      }
    }
    
    return NextResponse.json({
      success: true,
      message: 'Database initialized successfully'
    }), { status: 200 };
  } catch (error) {
    console.error('Init error:', error);
    return NextResponse.json({ error: 'Initialization failed' }, { status: 500 });
  }
}

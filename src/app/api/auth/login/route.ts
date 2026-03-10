import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { createToken, hashPassword, verifyPassword } from '@/lib/auth';

interface Admin {
  id: number;
  username: string;
  password_hash: string;
  email: string | null;
  is_superadmin: number;
  created_at: Date;
  last_login: Date | null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body) {
      return NextResponse.json({ error: 'No data provided' }, { status: 400 });
    }
    
    const { username, password } = body;
    
    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password required' }, { status: 400 });
    }
    
    // Find admin
    const admins = await query<Admin[]>(
      'SELECT * FROM admins WHERE username = ?',
      [username]
    );
    
    if (!admins || admins.length === 0) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }
    
    const admin = admins[0];
    
    // Verify password
    const isValid = await verifyPassword(password, admin.password_hash);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }
    
    // Create access token
    const token = createToken({ adminId: admin.id, username: admin.username });
    
    // Update last login
    await query(
      'UPDATE admins SET last_login = NOW() WHERE id = ?',
      [admin.id]
    );
    
    return NextResponse.json({
      success: true,
      access_token: token,
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        is_superadmin: Boolean(admin.is_superadmin)
      }
    }), { status: 200 };
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}

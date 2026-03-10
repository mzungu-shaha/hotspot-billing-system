import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verifyToken, getAuthToken } from '@/lib/auth';

interface Package {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  mikrotik_profile: string;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

// GET /api/packages - Get all active packages
export async function GET() {
  try {
    const packages = await query<Package[]>(
      'SELECT * FROM packages WHERE is_active = 1'
    );
    
    return NextResponse.json({
      packages: packages.map(pkg => ({
        id: pkg.id,
        name: pkg.name,
        description: pkg.description,
        price: Number(pkg.price),
        duration_minutes: pkg.duration_minutes,
        mikrotik_profile: pkg.mikrotik_profile,
        is_active: Boolean(pkg.is_active)
      }))},
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching packages:', error);
    return NextResponse.json({ error: 'Failed to fetch packages' }, { status: 500 });
  }
}

// POST /api/packages - Create new package (admin only)
export async function POST(request: NextRequest) {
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
    
    const body = await request.json();
    
    if (!body) {
      return NextResponse.json({ error: 'No data provided' }, { status: 400 });
    }
    
    const { name, description, price, duration_minutes, mikrotik_profile } = body;
    
    if (!name || !price || !duration_minutes || !mikrotik_profile) {
      return NextResponse.json({
        error: 'Name, price, duration, and MikroTik profile are required'
      }, { status: 400 });
    }
    
    // Check if package with same name exists
    const existing = await query<Package[]>(
      'SELECT id FROM packages WHERE name = ?',
      [name]
    );
    
    if (existing.length > 0) {
      return NextResponse.json({ error: 'Package with this name already exists' }, { status: 400 });
    }
    
    // Create package
    const result = await query<{ insertId: number }>(
      'INSERT INTO packages (name, description, price, duration_minutes, mikrotik_profile) VALUES (?, ?, ?, ?, ?)',
      [name, description || null, price, duration_minutes, mikrotik_profile]
    );
    
    return NextResponse.json({
      success: true,
      package: {
        id: result.insertId,
        name,
        description,
        price: Number(price),
        duration_minutes,
        mikrotik_profile,
        is_active: true
      }
    }, { status: 201 }
    );
  } catch (error) {
    console.error('Error creating package:', error);
    return NextResponse.json({ error: 'Failed to create package' }, { status: 500 });
  }
}

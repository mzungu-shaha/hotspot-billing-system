import { NextRequest, NextResponse } from 'next/server';

// POST /api/auth - Proxy to internal login
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Call internal API
    const response = await fetch(new URL('/api/auth/login', request.url).href, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Auth proxy error:', error);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

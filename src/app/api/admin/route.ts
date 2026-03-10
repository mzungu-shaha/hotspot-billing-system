import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';

export async function GET(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const authHeader = request.headers.get('authorization');

  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Route to appropriate admin endpoint
    if (pathname.includes('/dashboard')) {
      const response = await fetch(`${API_BASE_URL}/api/admin/dashboard`, {
        headers: { 'Authorization': authHeader }
      });
      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    } else if (pathname.includes('/users')) {
      const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
        headers: { 'Authorization': authHeader }
      });
      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    } else if (pathname.includes('/payments')) {
      const response = await fetch(`${API_BASE_URL}/api/admin/payments`, {
        headers: { 'Authorization': authHeader }
      });
      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: 'Request failed' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const authHeader = request.headers.get('authorization');

  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Extract user ID from pathname
  const match = pathname.match(/\/api\/admin\/users\/(\d+)/);
  if (!match) {
    return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
  }

  const userId = match[1];
  const body = await request.json();

  try {
    const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader
      },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json({ error: 'Request failed' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const authHeader = request.headers.get('authorization');

  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Extract user ID from pathname
  const match = pathname.match(/\/api\/admin\/users\/(\d+)/);
  if (!match) {
    return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
  }

  const userId = match[1];

  try {
    const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
      method: 'DELETE',
      headers: { 'Authorization': authHeader }
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json({ error: 'Request failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

// M-Pesa Configuration
const MPESA_CONSUMER_KEY = process.env.MPESA_CONSUMER_KEY || '';
const MPESA_CONSUMER_SECRET = process.env.MPESA_CONSUMER_SECRET || '';
const MPESA_SHORTCODE = process.env.MPESA_SHORTCODE || '174379';
const MPESA_PASSKEY = process.env.MPESA_PASSKEY || '';
const MPESA_ENV = process.env.MPESA_ENV || 'sandbox';

interface Package {
  id: number;
  name: string;
  price: number;
  duration_minutes: number;
  mikrotik_profile: string;
  is_active: number;
}

interface Payment {
  id: number;
  phone_number: string;
  amount: number;
  package_id: number;
  transaction_id: string;
  status: string;
  mpesa_checkout_id: string | null;
}

// Generate access token
async function getMpesaToken(): Promise<string | null> {
  try {
    const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
    
    const response = await fetch(
      MPESA_ENV === 'sandbox'
        ? 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
        : 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
      {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${auth}`,
        },
      }
    );
    
    const data = await response.json();
    return data.access_token || null;
  } catch (error) {
    console.error('Error getting M-Pesa token:', error);
    return null;
  }
}

// Initiate STK Push
async function initiateStkPush(phoneNumber: string, amount: number, transactionId: string): Promise<{ success: boolean; checkout_request_id?: string; error_message?: string }> {
  try {
    const token = await getMpesaToken();
    if (!token) {
      return { success: false, error_message: 'Failed to get M-Pesa token' };
    }
    
    const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
    const password = Buffer.from(`${MPESA_SHORTCODE}${MPESA_PASSKEY}${timestamp}`).toString('base64');
    
    const response = await fetch(
      MPESA_ENV === 'sandbox'
        ? 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest'
        : 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: MPESA_SHORTCODE,
          Password: password,
          Timestamp: timestamp,
          TransactionType: 'CustomerPayBillOnline',
          Amount: amount,
          PartyA: phoneNumber,
          PartyB: MPESA_SHORTCODE,
          PhoneNumber: phoneNumber,
          CallBackURL: `${process.env.MPESA_CALLBACK_URL || 'https://yourdomain.com/api/mpesa/callback'}`,
          AccountReference: transactionId,
          TransactionDesc: `Hotspot Billing - ${transactionId}`,
        }),
      }
    );
    
    const data = await response.json();
    
    if (data.CheckoutRequestID) {
      return { success: true, checkout_request_id: data.CheckoutRequestID };
    } else {
      return { success: false, error_message: data.errorMessage || 'Payment initiation failed' };
    }
  } catch (error) {
    console.error('Error initiating STK Push:', error);
    return { success: false, error_message: 'Payment initiation failed' };
  }
}

// POST /api/mpesa - Initiate payment
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body) {
      return NextResponse.json({ error: 'No data provided' }, { status: 400 });
    }
    
    const { phone_number, package_id } = body;
    
    if (!phone_number || !package_id) {
      return NextResponse.json({ error: 'Phone number and package ID required' }, { status: 400 });
    }
    
    // Get package
    const packages = await query<Package[]>(
      'SELECT * FROM packages WHERE id = ? AND is_active = 1',
      [package_id]
    );
    
    if (!packages || packages.length === 0) {
      return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    }
    
    const pkg = packages[0];
    
    // Generate transaction ID
    const transaction_id = `HOT${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    // Create pending payment record
    const result = await query<{ insertId: number }>(
      'INSERT INTO payments (phone_number, amount, package_id, transaction_id, status) VALUES (?, ?, ?, ?, ?)',
      [phone_number, pkg.price, package_id, transaction_id, 'pending']
    );
    
    // Initiate M-Pesa STK Push
    const mpesaResult = await initiateStkPush(phone_number, Number(pkg.price), transaction_id);
    
    if (mpesaResult.success) {
      // Update payment with checkout request ID
      await query(
        'UPDATE payments SET mpesa_checkout_id = ? WHERE id = ?',
        [mpesaResult.checkout_request_id, result.insertId]
      );
      
      return NextResponse.json({
        success: true,
        checkout_request_id: mpesaResult.checkout_request_id,
        transaction_id: transaction_id,
        message: 'Payment initiated. Please check your phone and enter your PIN.'
      }), { status: 200 };
    } else {
      // Mark payment as failed
      await query(
        'UPDATE payments SET status = ? WHERE id = ?',
        ['failed', result.insertId]
      );
      
      return NextResponse.json({
        success: false,
        error: mpesaResult.error_message || 'Payment initiation failed'
      }), { status: 400 };
    }
  } catch (error) {
    console.error('Payment error:', error);
    return NextResponse.json({ error: 'Payment failed' }, { status: 500 });
  }
}

// GET /api/mpesa/status/<transaction_id> - Get payment status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const transaction_id = searchParams.get('transaction_id');
    
    if (!transaction_id) {
      return NextResponse.json({ error: 'Transaction ID required' }, { status: 400 });
    }
    
    const payments = await query<Payment[]>(
      'SELECT * FROM payments WHERE transaction_id = ?',
      [transaction_id]
    );
    
    if (!payments || payments.length === 0) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }
    
    const payment = payments[0];
    
    return NextResponse.json({
      transaction_id: payment.transaction_id,
      status: payment.status,
      amount: Number(payment.amount),
      phone_number: payment.phone_number
    }), { status: 200 };
  } catch (error) {
    console.error('Error fetching payment status:', error);
    return NextResponse.json({ error: 'Failed to fetch payment status' }, { status: 500 });
  }
}

"use client";

import { useState, useEffect } from 'react';

interface Package {
  id: number;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  mikrotik_profile: string;
}

// Default packages to show when API is unavailable
const defaultPackages: Package[] = [
  { id: 1, name: '1 Hour', description: 'Quick access', price: 50, duration_minutes: 60, mikrotik_profile: 'default' },
  { id: 2, name: '24 Hours', description: 'Full day access', price: 200, duration_minutes: 1440, mikrotik_profile: 'default' },
  { id: 3, name: '7 Days', description: 'Weekly plan', price: 1000, duration_minutes: 10080, mikrotik_profile: 'default' },
];

export default function Home() {
  const [packages, setPackages] = useState<Package[]>(defaultPackages);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<{ username: string; password: string } | null>(null);

  useEffect(() => {
    fetchPackages();
  }, []);

  const fetchPackages = async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch('/api/packages', { signal: controller.signal });
      clearTimeout(timeoutId);
      
      const data = await response.json();
      if (data.packages && data.packages.length > 0) {
        setPackages(data.packages);
      }
      // If API fails or returns empty, we keep default packages
    } catch (error) {
      console.error('Error fetching packages:', error);
      // Keep default packages - no need to show error
    }
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes} minutes`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)} hour${minutes >= 120 ? 's' : ''}`;
    return `${Math.floor(minutes / 1440)} day${minutes >= 2880 ? 's' : ''}`;
  };

  const initiatePayment = async () => {
    if (!phoneNumber || !selectedPackage) {
      setStatus({ type: 'error', message: 'Please enter phone number and select a package' });
      return;
    }

    // Validate phone number (Kenyan format)
    const cleanPhone = phoneNumber.replace(/[\s\-\+]/g, '');
    if (!/^(0|254)[0-9]{9}$/.test(cleanPhone)) {
      setStatus({ type: 'error', message: 'Please enter a valid Kenyan phone number' });
      return;
    }

    setLoading(true);
    setStatus(null);
    setCredentials(null);

    try {
      const response = await fetch('/api/mpesa/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone_number: cleanPhone,
          package_id: selectedPackage.id
        })
      });

      const data = await response.json();

      if (data.success) {
        setStatus({ type: 'info', message: 'Payment request sent! Check your phone and enter your M-Pesa PIN.' });
        setPaymentStatus('pending');
        
        // Poll for payment status
        pollPaymentStatus(data.checkout_request_id);
      } else {
        setStatus({ type: 'error', message: data.error || 'Payment initiation failed' });
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const pollPaymentStatus = async (checkoutId: string) => {
    let attempts = 0;
    const maxAttempts = 30; // 5 minutes max

    const interval = setInterval(async () => {
      attempts++;
      
      try {
        const response = await fetch(`/api/mpesa/query/${checkoutId}`);
        const data = await response.json();

        if (data.status === 'completed') {
          clearInterval(interval);
          setPaymentStatus('completed');
          setStatus({ type: 'success', message: 'Payment successful! Your internet is now active.' });
          
          // Get user credentials
          fetchCredentials();
        } else if (data.status === 'failed') {
          clearInterval(interval);
          setPaymentStatus('failed');
          setStatus({ type: 'error', message: 'Payment failed. Please try again.' });
        }
      } catch (error) {
        console.error('Error checking payment status:', error);
      }

      if (attempts >= maxAttempts) {
        clearInterval(interval);
        setStatus({ type: 'error', message: 'Payment verification timeout. Please contact support.' });
      }
    }, 10000); // Check every 10 seconds
  };

  const fetchCredentials = async () => {
    try {
      const response = await fetch(`/api/admin/users?phone=${phoneNumber}`);
      const data = await response.json();
      if (data.users && data.users.length > 0) {
        setCredentials({
          username: data.users[0].mikrotik_username,
          password: data.users[0].mikrotik_password
        });
      }
    } catch (error) {
      console.error('Error fetching credentials:', error);
    }
  };

  return (
    <div className="min-vh-100 bg-light">
      {/* Header */}
      <header className="bg-primary text-white py-4">
        <div className="container">
          <div className="d-flex justify-content-between align-items-center">
            <h1 className="h3 mb-0">
              <i className="bi bi-wifi me-2"></i>
              WiFi Hotspot
            </h1>
            <a href="/admin" className="btn btn-outline-light btn-sm">
              Admin Login
            </a>
          </div>
        </div>
      </header>

      <main className="container py-5">
        {/* Hero Section */}
        <div className="text-center mb-5">
          <h2 className="display-5 fw-bold text-dark">Get Connected</h2>
          <p className="lead text-muted">
            Choose a package and pay with M-Pesa to access high-speed internet
          </p>
        </div>

        {/* Payment Form */}
        <div className="row justify-content-center">
          <div className="col-lg-6">
            <div className="card shadow-sm mb-4">
              <div className="card-body p-4">
                <h5 className="card-title mb-4">Enter Your Details</h5>
                
                {/* Phone Number Input */}
                <div className="mb-4">
                  <label htmlFor="phone" className="form-label">Phone Number</label>
                  <input
                    type="tel"
                    className="form-control form-control-lg"
                    id="phone"
                    placeholder="0712345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    disabled={paymentStatus === 'completed'}
                  />
                  <div className="form-text">Enter your M-Pesa registered phone number</div>
                </div>

                {/* Package Selection */}
                <div className="mb-4">
                  <label className="form-label">Select Package</label>
                  <div className="row g-3">
                    {packages.map((pkg) => (
                      <div key={pkg.id} className="col-6">
                        <div
                          className={`card h-100 package-card ${selectedPackage?.id === pkg.id ? 'border-primary' : ''}`}
                          style={{ 
                            cursor: 'pointer',
                            borderWidth: selectedPackage?.id === pkg.id ? '2px' : '1px'
                          }}
                          onClick={() => {
                            if (paymentStatus !== 'completed') {
                              setSelectedPackage(pkg);
                            }
                          }}
                        >
                          <div className="card-body text-center">
                            <h5 className="card-title text-primary fw-bold">{pkg.name}</h5>
                            <p className="card-text text-muted small">{pkg.description}</p>
                            <div className="h4 text-dark fw-bold">KES {pkg.price}</div>
                            <small className="text-muted">{formatDuration(pkg.duration_minutes)}</small>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Status Messages */}
                {status && (
                  <div className={`alert alert-${status.type === 'error' ? 'danger' : status.type} alert-dismissible fade show`} role="alert">
                    {status.message}
                    <button type="button" className="btn-close" onClick={() => setStatus(null)}></button>
                  </div>
                )}

                {/* Credentials Display */}
                {credentials && (
                  <div className="alert alert-success" role="alert">
                    <h5 className="alert-heading">🎉 Payment Successful!</h5>
                    <p className="mb-2">Your internet is now active. Use these credentials to connect:</p>
                    <hr />
                    <div className="row">
                      <div className="col-6">
                        <strong>Username:</strong><br />
                        <code className="d-block mt-1 p-2 bg-light rounded">{credentials.username}</code>
                      </div>
                      <div className="col-6">
                        <strong>Password:</strong><br />
                        <code className="d-block mt-1 p-2 bg-light rounded">{credentials.password}</code>
                      </div>
                    </div>
                    <hr />
                    <p className="mb-0 small text-muted">
                      Connect to the WiFi network and enter these credentials when prompted.
                    </p>
                  </div>
                )}

                {/* Pay Button */}
                {!credentials && (
                  <button
                    className="btn btn-primary btn-lg w-100"
                    onClick={initiatePayment}
                    disabled={loading || !selectedPackage || !phoneNumber}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                        Processing...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-phone me-2"></i>
                        Pay with M-Pesa
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Features */}
        <div className="row mt-5 text-center">
          <div className="col-md-4 mb-3">
            <div className="p-4">
              <div className="display-6 text-primary mb-3">⚡</div>
              <h5>Fast Connection</h5>
              <p className="text-muted">High-speed internet access</p>
            </div>
          </div>
          <div className="col-md-4 mb-3">
            <div className="p-4">
              <div className="display-6 text-primary mb-3">🔒</div>
              <h5>Secure</h5>
              <p className="text-muted">Safe and reliable connectivity</p>
            </div>
          </div>
          <div className="col-md-4 mb-3">
            <div className="p-4">
              <div className="display-6 text-primary mb-3">💰</div>
              <h5>Affordable</h5>
              <p className="text-muted">Flexible packages for everyone</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-dark text-white py-4 mt-5">
        <div className="container text-center">
          <p className="mb-0">&copy; {new Date().getFullYear()} WiFi Hotspot System. All rights reserved.</p>
        </div>
      </footer>

      <style jsx global>{`
        .package-card {
          transition: all 0.2s ease;
        }
        .package-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        }
      `}</style>
    </div>
  );
}

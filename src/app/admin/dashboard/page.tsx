"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface DashboardData {
  total_users: number;
  active_sessions: number;
  daily_revenue: number;
  monthly_revenue: number;
  total_revenue: number;
  recent_payments: Array<{
    id: number;
    phone_number: string;
    amount: number;
    status: string;
    created_at: string;
    package: { name: string };
  }>;
}

interface User {
  id: number;
  phone_number: string;
  mikrotik_username: string;
  expiry_time: string;
  is_active: boolean;
  package: { name: string } | null;
}

interface Package {
  id: number;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  mikrotik_profile: string;
  is_active: boolean;
}

export default function Dashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) {
      router.push('/admin');
      return;
    }
    fetchDashboard();
  }, [router]);

  const fetchWithAuth = async (url: string) => {
    const token = localStorage.getItem('admin_token');
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (response.status === 401) {
      localStorage.removeItem('admin_token');
      router.push('/admin');
      throw new Error('Unauthorized');
    }
    
    return response;
  };

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const response = await fetchWithAuth('/api/admin/dashboard');
      const data = await response.json();
      setDashboardData(data);
    } catch (err) {
      console.error('Error fetching dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchWithAuth('/api/admin/users');
      const data = await response.json();
      setUsers(data.users || []);
    } catch (err) {
      setError('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchWithAuth('/api/admin/payments');
      const data = await response.json();
      setPayments(data.payments || []);
    } catch (err) {
      setError('Failed to fetch payments');
    } finally {
      setLoading(false);
    }
  };

  const fetchPackages = async () => {
    try {
      const response = await fetch('/api/packages');
      const data = await response.json();
      setPackages(data.packages || []);
    } catch (err) {
      console.error('Error fetching packages:', err);
    }
  };

  const handleTabChange = async (tab: string) => {
    setActiveTab(tab);
    setError(null);
    
    if (tab === 'users') {
      await fetchUsers();
    } else if (tab === 'payments') {
      await fetchPayments();
    } else if (tab === 'packages') {
      await fetchPackages();
    } else if (tab === 'dashboard') {
      await fetchDashboard();
    }
  };

  const toggleUserStatus = async (userId: number, currentStatus: boolean) => {
    try {
      const token = localStorage.getItem('admin_token');
      await fetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ is_active: !currentStatus })
      });
      fetchUsers(); // Refresh the list
    } catch (err) {
      setError('Failed to update user');
    }
  };

  const deleteUser = async (userId: number) => {
    if (!confirm('Are you sure you want to delete this user?')) return;
    
    try {
      const token = localStorage.getItem('admin_token');
      await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      fetchUsers(); // Refresh the list
    } catch (err) {
      setError('Failed to delete user');
    }
  };

  const handleCreatePackage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/packages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: formData.get('name'),
          description: formData.get('description'),
          price: parseFloat(formData.get('price') as string),
          duration_minutes: parseInt(formData.get('duration_minutes') as string),
          mikrotik_profile: formData.get('mikrotik_profile')
        })
      });
      
      if (response.ok) {
        fetchPackages();
        (e.target as HTMLFormElement).reset();
      }
    } catch (err) {
      setError('Failed to create package');
    }
  };

  const logout = () => {
    localStorage.removeItem('admin_token');
    router.push('/admin');
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
    return `${Math.floor(minutes / 1440)}d`;
  };

  return (
    <div className="min-vh-100 bg-light">
      {/* Header */}
      <header className="bg-dark text-white py-3">
        <div className="container-fluid">
          <div className="d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center">
              <a href="/" className="text-white text-decoration-none me-4">
                <i className="bi bi-arrow-left"></i>
              </a>
              <h4 className="mb-0">Admin Dashboard</h4>
            </div>
            <button className="btn btn-outline-light btn-sm" onClick={logout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-bottom">
        <div className="container-fluid">
          <ul className="nav nav-tabs">
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => handleTabChange('dashboard')}
              >
                Dashboard
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => handleTabChange('users')}
              >
                Users
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === 'payments' ? 'active' : ''}`}
                onClick={() => handleTabChange('payments')}
              >
                Payments
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === 'packages' ? 'active' : ''}`}
                onClick={() => handleTabChange('packages')}
              >
                Packages
              </button>
            </li>
          </ul>
        </div>
      </div>

      {/* Content */}
      <main className="container-fluid py-4">
        {error && (
          <div className="alert alert-danger alert-dismissible fade show" role="alert">
            {error}
            <button type="button" className="btn-close" onClick={() => setError(null)}></button>
          </div>
        )}

        {loading && (
          <div className="text-center py-5">
            <div className="spinner-border" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        )}

        {/* Dashboard Tab */}
        {!loading && activeTab === 'dashboard' && dashboardData && (
          <div>
            {/* Stats Cards */}
            <div className="row g-3 mb-4">
              <div className="col-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <h6 className="text-muted mb-2">Total Users</h6>
                    <div className="h3 mb-0">{dashboardData.total_users}</div>
                  </div>
                </div>
              </div>
              <div className="col-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <h6 className="text-muted mb-2">Active Sessions</h6>
                    <div className="h3 mb-0 text-success">{dashboardData.active_sessions}</div>
                  </div>
                </div>
              </div>
              <div className="col-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <h6 className="text-muted mb-2">Daily Revenue</h6>
                    <div className="h3 mb-0">KES {dashboardData.daily_revenue.toFixed(2)}</div>
                  </div>
                </div>
              </div>
              <div className="col-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <h6 className="text-muted mb-2">Monthly Revenue</h6>
                    <div className="h3 mb-0">KES {dashboardData.monthly_revenue.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Payments */}
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">Recent Payments</h5>
              </div>
              <div className="card-body">
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>Phone</th>
                        <th>Package</th>
                        <th>Amount</th>
                        <th>Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardData.recent_payments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center text-muted py-4">
                            No payments yet
                          </td>
                        </tr>
                      ) : (
                        dashboardData.recent_payments.map((payment) => (
                          <tr key={payment.id}>
                            <td>{payment.phone_number}</td>
                            <td>{payment.package?.name || 'N/A'}</td>
                            <td>KES {payment.amount}</td>
                            <td>{formatDate(payment.created_at)}</td>
                            <td>
                              <span className={`badge bg-${payment.status === 'completed' ? 'success' : 'warning'}`}>
                                {payment.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {!loading && activeTab === 'users' && (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">All Users</h5>
              <button className="btn btn-sm btn-primary" onClick={fetchUsers}>
                Refresh
              </button>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-hover mb-0">
                  <thead>
                    <tr>
                      <th>Phone</th>
                      <th>Username</th>
                      <th>Package</th>
                      <th>Expires</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-muted py-4">
                          No users found
                        </td>
                      </tr>
                    ) : (
                      users.map((user) => (
                        <tr key={user.id}>
                          <td>{user.phone_number}</td>
                          <td><code>{user.mikrotik_username}</code></td>
                          <td>{user.package?.name || 'N/A'}</td>
                          <td>{user.expiry_time ? formatDate(user.expiry_time) : 'N/A'}</td>
                          <td>
                            <span className={`badge bg-${user.is_active ? 'success' : 'secondary'}`}>
                              {user.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <button
                              className={`btn btn-sm btn-${user.is_active ? 'warning' : 'success'} me-1`}
                              onClick={() => toggleUserStatus(user.id, user.is_active)}
                            >
                              {user.is_active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => deleteUser(user.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Payments Tab */}
        {!loading && activeTab === 'payments' && (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">All Payments</h5>
              <button className="btn btn-sm btn-primary" onClick={fetchPayments}>
                Refresh
              </button>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-hover mb-0">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Phone</th>
                      <th>Package</th>
                      <th>Amount</th>
                      <th>Receipt</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center text-muted py-4">
                          No payments found
                        </td>
                      </tr>
                    ) : (
                      payments.map((payment) => (
                        <tr key={payment.id}>
                          <td>{payment.id}</td>
                          <td>{payment.phone_number}</td>
                          <td>{payment.package?.name || 'N/A'}</td>
                          <td>KES {payment.amount}</td>
                          <td><code className="small">{payment.mpesa_receipt || 'N/A'}</code></td>
                          <td>
                            <span className={`badge bg-${
                              payment.status === 'completed' ? 'success' : 
                              payment.status === 'pending' ? 'warning' : 'danger'
                            }`}>
                              {payment.status}
                            </span>
                          </td>
                          <td>{formatDate(payment.created_at)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Packages Tab */}
        {!loading && activeTab === 'packages' && (
          <div className="row">
            <div className="col-lg-8">
              <div className="card">
                <div className="card-header">
                  <h5 className="mb-0">Packages</h5>
                </div>
                <div className="card-body">
                  <div className="table-responsive">
                    <table className="table table-hover mb-0">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Description</th>
                          <th>Price</th>
                          <th>Duration</th>
                          <th>Profile</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {packages.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center text-muted py-4">
                              No packages found
                            </td>
                          </tr>
                        ) : (
                          packages.map((pkg) => (
                            <tr key={pkg.id}>
                              <td>{pkg.name}</td>
                              <td>{pkg.description}</td>
                              <td>KES {pkg.price}</td>
                              <td>{formatDuration(pkg.duration_minutes)}</td>
                              <td><code>{pkg.mikrotik_profile}</code></td>
                              <td>
                                <span className={`badge bg-${pkg.is_active ? 'success' : 'secondary'}`}>
                                  {pkg.is_active ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="card">
                <div className="card-header">
                  <h5 className="mb-0">Add New Package</h5>
                </div>
                <div className="card-body">
                  <form onSubmit={handleCreatePackage}>
                    <div className="mb-3">
                      <label className="form-label">Name</label>
                      <input type="text" name="name" className="form-control" required />
                    </div>
                    <div className="mb-3">
                      <label className="form-label">Description</label>
                      <input type="text" name="description" className="form-control" />
                    </div>
                    <div className="mb-3">
                      <label className="form-label">Price (KES)</label>
                      <input type="number" name="price" className="form-control" required min="1" />
                    </div>
                    <div className="mb-3">
                      <label className="form-label">Duration (minutes)</label>
                      <input type="number" name="duration_minutes" className="form-control" required min="1" />
                      <div className="form-text">60 = 1 hour, 1440 = 24 hours, 10080 = 7 days</div>
                    </div>
                    <div className="mb-3">
                      <label className="form-label">MikroTik Profile</label>
                      <input type="text" name="mikrotik_profile" className="form-control" required defaultValue="default" />
                    </div>
                    <button type="submit" className="btn btn-primary w-100">
                      Create Package
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

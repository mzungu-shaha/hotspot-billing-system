# MikroTik Hotspot Billing System - Complete Setup Guide

This guide walks you through setting up the entire system from scratch.

---

## Prerequisites Checklist

Before starting, ensure you have these installed:

| Software | Version | Purpose |
|----------|---------|---------|
| Git | Latest | Version control |
| Bun | Latest | Package manager & runtime |
| MySQL | 8.0+ | Database |
| Web Browser | Latest | Testing the app |

### Installing Prerequisites

**1. Install Git**
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install git

# Windows - Download from https://git-scm.com/
```

**2. Install Bun**
```bash
curl -fsSL https://bun.sh/install | bash
```

**3. Install MySQL**
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install mysql-server

# Start MySQL service
sudo systemctl start mysql
sudo systemctl enable mysql

# Secure MySQL installation
sudo mysql_secure_installation
```

---

## Step 1: Clone the Repository

Open terminal and run:

```bash
git clone <REPOSITORY_URL>
cd <REPOSITORY_NAME>
```

---

## Step 2: Set Up MySQL Database

**Login to MySQL:**
```bash
mysql -u root -p
```

Enter your MySQL password when prompted.

**Create the database:**
```sql
CREATE DATABASE hotspot_billing CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

**Verify database was created:**
```sql
SHOW DATABASES;
```

You should see `hotspot_billing` in the list.

**Exit MySQL:**
```sql
EXIT;
```

---

## Step 3: Configure Environment Variables

Create a file named `.env.local` in the project root:

```bash
touch .env.local
```

Open `.env.local` in a text editor and add these values:

```env
# Database Configuration (REQUIRED)
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=hotspot_billing

# Security (REQUIRED)
# Generate a random string for JWT_SECRET
JWT_SECRET=your-super-change-this

-secret-jwt-key# M-Pesa - Configuration (Optional use not testing)
# dummy values if Get these from https://developer.safaricom.co.ke/
MPESA_CONSUMER_KEY=dummy_key
MPESA_CONSUMER_SECRET=dummy_secret
MPESA_PASSKEY=dummy_passkey
MPESA_SHORTCODE=174379
MPESA_ENV=sandbox
MPESA_CALLBACK_URL=http://localhost:3000/api/mpesa/callback

# Admin Configuration
ADMIN_PASSWORD=admin123
```

**Important:** Replace `your_mysql_password_here` with your actual MySQL password.

---

## Step 4: Install Dependencies

```bash
bun install
```

This will install all required packages including:
- next (React framework)
- react, react-dom
- mysql2 (MySQL driver)
- bcryptjs (Password hashing)
- jsonwebtoken (JWT authentication)

---

## Step 5: Start the Development Server

```bash
bun dev
```

You should see output like:
```
▲ Next.js 16.x.x
- Local: http://localhost:3000
- Network: http://127.0.0.1:3000
```

The app is now running at **http://localhost:3000**

---

## Step 6: Initialize the Database

Open your web browser and visit:

```
http://localhost:3000/api/admin/init
```

**Expected Response:**
```json
{
  "message": "Database initialized successfully",
  "admin": "admin"
}
```

This creates all required tables:
- `admins` - Admin users
- `users` - Hotspot users
- `packages` - Internet packages
- `payments` - Payment records

---

## Step 7: Test the Application

### Test 1: Homepage
Open: **http://localhost:3000**

You should see the package selection page with packages displayed.

### Test 2: Admin Login
Open: **http://localhost:3000/admin**

Login with:
- **Username:** admin
- **Password:** admin123

You should see the admin dashboard with stats.

---

## Troubleshooting

### Issue: "Can't connect to MySQL server"
**Solution:** MySQL is not running. Start it:
```bash
sudo systemctl start mysql
```

### Issue: "Access denied for user 'root'@'localhost'"
**Solution:** Check your DB_PASSWORD in `.env.local` matches your MySQL password.

### Issue: "Database 'hotspot_billing' doesn't exist"
**Solution:** Create the database:
```sql
CREATE DATABASE hotspot_billing;
```

### Issue: Preview still loading forever
**Solution:** 
1. Make sure you ran Step 6 (initialize database)
2. Check `.env.local` has correct DB credentials
3. Restart the dev server: Stop (Ctrl+C) and run `bun dev` again

---

## Default Data Created

After initialization:

| Entity | Default Values |
|--------|----------------|
| Admin | username: `admin`, password: `admin123` |
| Packages | 1 Hour (100 KES), 24 Hours (500 KES), 7 Days (2000 KES) |

---

## Next Steps (Optional)

### M-Pesa Payments
To enable real M-Pesa payments:
1. Register at https://developer.safaricom.co.ke/
2. Create an app to get Consumer Key and Secret
3. Update `.env.local` with real M-Pesa credentials
4. Update MPESA_CALLBACK_URL with your public URL

### Mikrotik Router Integration
Configure your MikroTik router settings in the admin panel to enable automatic user creation on the router.

---

## Summary of Commands

```bash
# Clone
git clone <repo>

# MySQL
mysql -u root -p
CREATE DATABASE hotspot_billing;
EXIT;

# Setup
cp .env.example .env.local
# Edit .env.local with your values

# Run
bun install
bun dev

# Initialize
# Visit http://localhost:3000/api/admin/init

# Test
# Homepage: http://localhost:3000
# Admin: http://localhost:3000/admin (admin/admin123)
```

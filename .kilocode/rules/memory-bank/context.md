# Active Context: MikroTik Hotspot Billing System

## Current State

**Project Status**: ✅ Implementation Complete - Migrated to Next.js API Routes

The MikroTik Hotspot Billing System has been converted from Flask to Next.js API routes for simpler deployment. The system now runs entirely within Next.js.

## Recently Completed

- [x] Convert Flask backend to Next.js API routes
- [x] Add npm dependencies (mysql2, bcryptjs, jsonwebtoken)
- [x] Create database utility (src/lib/db.ts) with MySQL connection
- [x] Create auth utility (src/lib/auth.ts) with JWT handling
- [x] Convert auth routes to Next.js API
- [x] Convert admin dashboard, users, payments routes
- [x] Convert packages routes to Next.js API
- [x] Convert M-Pesa routes to Next.js API
- [x] Create .env.example template
- [x] Fix preview infinite loading - add default packages and timeout

## Current Structure

### Frontend (`/src`)
| File/Directory | Purpose |
|----------------|---------|
| `lib/db.ts` | MySQL database connection |
| `lib/auth.ts` | JWT authentication utilities |
| `app/api/auth/login/route.ts` | Admin login endpoint |
| `app/api/admin/dashboard/route.ts` | Dashboard metrics |
| `app/api/admin/users/route.ts` | User management |
| `app/api/admin/payments/route.ts` | Payment history |
| `app/api/admin/init/route.ts` | Database initialization |
| `app/api/packages/route.ts` | Package CRUD |
| `app/api/mpesa/route.ts` | M-Pesa payment initiation |

### Backend (Removed)
The Flask backend has been removed. All functionality is now in Next.js API routes.

### Environment Variables Required
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=hotspot_billing
JWT_SECRET=your-secret-key
MPESA_CONSUMER_KEY=your_key
MPESA_CONSUMER_SECRET=your_secret
MPESA_PASSKEY=your_passkey
```

## Session History

| Date | Changes |
|------|---------|
| Initial | Created MikroTik Hotspot Billing System with Flask backend |
| Latest | Converted Flask backend to Next.js API routes for easier deployment |

## Deployment Notes

1. Create a MySQL database and configure environment variables
2. Run `/api/admin/init` to create tables and default admin
3. Default admin: username=`admin`, password=`admin123`
4. Deploy to Kilo - no separate backend server needed

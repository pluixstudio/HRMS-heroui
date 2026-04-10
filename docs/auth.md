Auth Stack
Provider:   NextAuth.js v5 (beta — App Router native)
Strategy:   Credentials (email+password) + optional Google/Microsoft SSO
Sessions:   JWT tokens, stored in httpOnly cookies
Expiry:     8 hours inactivity → force re-auth
2FA:        TOTP via otpauth + QR code display (optional per company)
Magic link: For candidate portal — no password, 72h expiry

Route Groups & Protection
app/
├── (auth)/                     ← Public. No auth required.
│   ├── login/page.tsx
│   ├── forgot-password/page.tsx
│   └── reset-password/page.tsx
│
├── (candidate)/                ← Magic-link auth only.
│   ├── apply/[jobId]/page.tsx
│   └── onboarding/[token]/page.tsx
│
├── (admin)/                    ← role === 'admin' only
│   ├── dashboard/page.tsx
│   ├── people/...
│   ├── recruitment/...
│   ├── documents/...
│   ├── time/...
│   ├── performance/...
│   ├── analytics/...
│   └── settings/...
│
├── (manager)/                  ← role === 'manager' OR 'admin'
│   ├── manager/dashboard/page.tsx
│   ├── manager/team/page.tsx
│   └── manager/approvals/page.tsx
│
└── (employee)/                 ← Any authenticated user
    ├── me/dashboard/page.tsx
    ├── me/profile/page.tsx
    ├── me/leave/page.tsx
    ├── me/documents/page.tsx
    └── me/performance/page.tsx

Middleware (middleware.ts)
// middleware.ts — runs on every request
export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;
    
    // Admin-only routes
    if (path.startsWith('/dashboard') || path.startsWith('/people')
     || path.startsWith('/recruitment') || path.startsWith('/documents')
     || path.startsWith('/analytics') || path.startsWith('/settings')) {
      if (token?.role !== 'admin') return redirectTo('/me/dashboard');
    }
    
    // Manager routes (admin can also access)
    if (path.startsWith('/manager')) {
      if (!['admin','manager'].includes(token?.role)) return redirectTo('/me/dashboard');
    }
  },
  { pages: { signIn: '/login' } }
);

// RBAC helper for tRPC procedures:
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN' });
  return next();
});

Login Page Requirements
•	Company logo centred at top
•	Email + Password inputs with proper labels
•	'Forgot password' link below password field
•	'Remember me' checkbox (extends session to 30 days)
•	Submit button: loading state while authenticating
•	Error state: 'Invalid email or password' — never specify which is wrong
•	After 5 failed attempts: 15 min lockout with countdown timer
•	SSO buttons (Google / Microsoft) below divider — only if configured
•	2FA screen: appears after credentials if 2FA enabled — 6-digit TOTP input

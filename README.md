# POS System

A modern Point of Sale system built with Next.js, TypeScript, Tailwind CSS, shadcn/ui, with Supabase PostgreSQL database for cloud storage and optional Tauri desktop app for offline capabilities.

## Features

### Core Functionality
- **Product Management**: Add, edit, and manage products with categories, pricing, inventory tracking, production and expiration dates
- **Category Management**: Organize products with custom categories
- **Customer Management**: Track customers and manage customer debts
- **Debt Management**: Record and track customer debts with payment history
- **Inventory Control**: Real-time stock tracking with low stock alerts and automatic updates
- **POS Interface**: Intuitive checkout interface with cart management and multiple payment methods
- **Sales History**: Comprehensive transaction history with detailed reporting and analytics
- **Cloud Database**: Supabase PostgreSQL for reliable cloud data storage
- **Offline Mode** (Desktop App): Work without internet connection with local encrypted database

### Desktop App Features (Tauri)
- **Offline Authentication**: Login and work without internet using cached credentials
- **Local Encrypted Database**: SQLite with SQLCipher encryption for secure local storage
- **Automatic Sync**: Pull-then-push synchronization when online
- **Outbox Pattern**: Queue operations performed offline for later sync
- **User Management**: Admin-only user creation and management
- **Sync Status**: Real-time sync status monitoring

### Technical Features
- **Hybrid Architecture**: Cloud-first with offline fallback
- **Real-time Sync**: Instant data synchronization across all devices
- **Responsive Design**: Mobile-first design that works on all devices with fixed viewport height and custom scrollbars
- **Dark/Light Theme**: Professional themes with system preference support
- **Type-Safe**: Full TypeScript support with proper type definitions
- **Smart Forms**: Product form pre-fills data when editing and remembers recent entries
- **Expiration Tracking**: Automatic expiration warnings and sales prevention for expired products

## Getting Started

### Web Version (Browser)

1. Clone the repository

2. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

3. Set up Supabase:
   - Create a new project at [supabase.com](https://supabase.com)
   - Go to Project Settings > API
   - Copy your project URL and anon key

4. Set up environment variables in the Vars section of the v0 sidebar:
   \`\`\`
   NEXT_PUBLIC_SUPABASE_URL=your_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   \`\`\`

5. Run the database setup scripts:
   - In v0, the SQL scripts will be executed automatically
   - Or run them manually in the Supabase SQL Editor:
     - `scripts/supabase_001_create_tables.sql`

6. Run the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

7. Open [http://localhost:3000](http://localhost:3000) in your browser

### Desktop App (Tauri - Offline Capable)

1. Follow steps 1-5 from Web Version setup

2. Install Rust (required for Tauri):
   \`\`\`bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   \`\`\`

3. Install Tauri CLI:
   \`\`\`bash
   npm install -g @tauri-apps/cli
   \`\`\`

4. Run the desktop app in development:
   \`\`\`bash
   npm run tauri:dev
   \`\`\`

5. Build the desktop app for production:
   \`\`\`bash
   npm run tauri:build
   \`\`\`

## Architecture

### Hybrid Cloud + Offline System

The POS system uses a hybrid architecture:

**Web Version (Browser)**:
- Direct connection to Supabase
- Real-time data sync
- Works only when online
- Uses localStorage for settings

**Desktop Version (Tauri)**:
- Local SQLite database with SQLCipher encryption
- Offline authentication with Argon2id password hashing
- Pull-then-push sync strategy
- Outbox pattern for offline operations
- Works fully offline after initial setup

### Authentication Flow

**Online Login**:
1. User enters credentials
2. Verified against Supabase Auth
3. Credentials cached locally with Argon2id hash
4. User data synced to local database

**Offline Login**:
1. User enters credentials
2. Verified against local Argon2id hash
3. Session created from cached user data
4. Operations queued in outbox for later sync

### Sync Strategy

**Pull Phase**:
1. Fetch latest data from Supabase (products, categories, customers, settings)
2. Update local database with changes since last sync
3. Resolve conflicts (server wins by default)

**Push Phase**:
1. Process outbox items (sales, debts, inventory movements)
2. Send to Supabase with retry logic
3. Mark as synced on success
4. Increment retry count on failure

## Database Schema

The system uses the following tables:

**Cloud (Supabase)**:
- **categories**: Product categories
- **products**: Product catalog with pricing and inventory
- **customers**: Customer information and debt tracking
- **sales**: Sales transactions
- **sale_items**: Individual items in each sale
- **debts**: Customer debt records
- **debt_payments**: Debt payment history
- **settings**: System settings

**Local (SQLite - Desktop App Only)**:
- All cloud tables plus:
- **users**: Cached user accounts with password hashes
- **outbox**: Queued operations for sync
- **sync_state**: Sync status and timestamps
- **inventory_movements**: Stock adjustments

## Usage

### Adding Products
1. Navigate to the Inventory page
2. Click "Add Product"
3. Fill in product details (name, price, SKU, stock quantity, production date, expiration date, etc.)
4. Save the product - it's instantly synced to Supabase (or queued if offline)

### Making a Sale
1. From the main POS page, search or browse products
2. Click "Add to Cart" on products (expired products cannot be added)
3. Adjust quantities in the cart sidebar
4. Click "Checkout" when ready
5. Select payment method (full payment or debt)
6. Complete the sale - automatically saved and synced

### Managing Customers
1. Navigate to the Customers page
2. Add new customers with contact information
3. View customer debt totals
4. Select customers during checkout for debt tracking

### Managing Debts
1. Navigate to the Debts page
2. View all debts by status (pending, partial, paid)
3. Click "Add Payment" to record debt payments
4. Debts automatically update customer totals

### User Management (Admin Only - Desktop App)
1. Login as admin user
2. Navigate to Users page (visible only to admins)
3. Create new users with email, username, password, and role
4. Disable users as needed
5. User creation requires online connection

### Sync Status (Desktop App)
- Sync status widget shows in header
- Green checkmark: All synced
- Clock icon: Pending operations
- Spinning icon: Syncing now
- Red icon: Sync error
- Click refresh button to manually trigger sync

## Project Structure

\`\`\`
├── app/                    # Next.js app directory
│   ├── page.tsx           # Main POS interface
│   ├── inventory/         # Inventory management
│   ├── sales/             # Sales history
│   ├── customers/         # Customer management
│   ├── debts/             # Debt tracking
│   ├── categories/        # Category management
│   ├── settings/          # System settings
│   ├── auth/login/        # Login page (Tauri)
│   ├── admin/users/       # User management (Admin only)
│   └── globals.css        # Global styles
├── components/            # React components
│   ├── ui/               # shadcn/ui components
│   ├── product-card.tsx  # Product display
│   ├── cart-item.tsx     # Cart item component
│   ├── sync-status.tsx   # Sync status widget
│   └── ...
├── lib/                   # Utility functions
│   ├── db.ts             # Database operations (hybrid)
│   ├── tauri-auth.ts     # Tauri authentication
│   ├── types.ts          # TypeScript types
│   └── supabase/         # Supabase client setup
├── src-tauri/            # Tauri Rust backend
│   ├── src/
│   │   ├── main.rs       # Tauri entry point
│   │   ├── auth.rs       # Authentication logic
│   │   ├── db.rs         # SQLite operations
│   │   └── sync.rs       # Sync engine
│   ├── Cargo.toml        # Rust dependencies
│   └── tauri.conf.json   # Tauri configuration
└── scripts/              # Database setup scripts
    └── supabase_001_create_tables.sql
\`\`\`

## Technologies Used

- **Frontend**: Next.js 15, React, TypeScript
- **Styling**: Tailwind CSS v4, shadcn/ui
- **Database**: Supabase (PostgreSQL), SQLite with SQLCipher
- **Desktop**: Tauri (Rust)
- **Authentication**: Supabase Auth, Argon2id
- **State Management**: React hooks
- **Icons**: Lucide React
- **Security**: SQLCipher encryption, OS keychain integration

## Deployment

### Web Version (Vercel)

1. Push your code to GitHub
2. Import your repository in Vercel
3. Add environment variables in Vercel project settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy!

### Desktop App Distribution

1. Build for your platform:
   \`\`\`bash
   npm run tauri:build
   \`\`\`

2. Find installers in `src-tauri/target/release/bundle/`

3. Distribute installers to users

4. Users need to configure Supabase credentials on first run

## Troubleshooting

### Desktop App Issues

**"Database tables not found"**:
- Run SQL scripts in Supabase first
- Trigger initial sync after login

**"Sync failing"**:
- Check internet connection
- Verify Supabase credentials
- Check sync status for error details

**"Cannot login offline"**:
- Must login online at least once
- Credentials are cached after first online login

**"User creation failed"**:
- User creation requires online connection
- Only admins can create users
- Check Supabase service role key

### General Issues

**"Products not loading"**:
- Check Supabase connection
- Verify database tables exist
- Check browser console for errors

**"Expired products in cart"**:
- System prevents adding expired products
- Check product expiration dates

## Security Notes

- Desktop app uses SQLCipher for database encryption
- Encryption key stored in OS keychain
- Passwords hashed with Argon2id (256,000 iterations)
- Offline credentials never sent to server
- All network requests use HTTPS

## Future Enhancements

- Receipt printing
- Barcode scanning
- Advanced reporting and analytics
- Multi-location support
- Discount and promotion system
- Email notifications
- Backup and restore

## License

MIT License - feel free to use this project for your own purposes.

# NeerThikana (নীরঠিকানা) 🏡
### Smart Property & Rental Platform for Bangladesh
**Architecture**: Node.js + Express.js backend | MySQL database (with zero-config fallback) | HTML5 / CSS3 / Vanilla JavaScript frontend  
**Team**: DuoLogic  
**Coverage**: All 64 Districts of Bangladesh | 107+ Realistic Rental Listings

---

## 📌 Project Overview
NeerThikana solves the #1 frustration tenants face in Bangladesh: **unexpected utility and service bills**. Conventional rental portals only advertise the raw flat rent, whereas NeerThikana enforces total monthly living transparency:

$$\text{Total Monthly Cost} = \text{Base Rent} + \text{Service Charge} + \text{Titas/LPG Gas} + \text{WASA Water} + \text{Electricity}$$

---

## 🌟 All 6 Core Proposal Features Implemented

### 1. Rental Listings & Landlord Inventory Management (`/inventory`, `/post-property`)
- **Landlord Inventory Dashboard**: Track active available units, rented units, and monthly occupied rent revenue.
- **Dhaka & Bangladesh Locality Attributes**: Living categories (Family, Bachelor Male, Bachelor Female, Sublet), 64 Districts with Dhaka thanas (Mirpur, Dhanmondi, Uttara, Bashundhara, Mohammadpur, Gulshan, etc.), Bedrooms, Bathrooms, Balconies, Floor level, Lift/Elevator availability.
- **Utility Indicators**: Gas supply type (**Titas Line Gas** vs **LPG Cylinder**), WASA water supply type, prepaid card electricity meter, generator backup level.
- **Instant Status Toggle**: One-click Vacancy Status Toggle (`Mark as Rented` $\leftrightarrow$ `Mark as Available`) and property deletion.

### 2. Search by Total Monthly Cost (Including Utilities) (`/search`, `/`)
- **Interactive Total Monthly Cost Slider**: Filter from ৳5,000 to ৳80,000+/mo so tenants never exceed their true budget.
- **Nationwide 64-District Dropdown**: Easily explore properties in Dhaka, Chattogram, Sylhet, Rajshahi, Khulna, Barishal, Rangpur, Mymensingh, and all 64 districts.
- **Dhaka Sub-area Thana Filter**: Filter by Dhaka neighborhoods with metro rail connectivity.
- **Property Details View**: Comprehensive itemized financial sheet and Bangladesh living scorecard.

### 3. Tenant-Landlord In-App Messaging (`/messages`)
- **Direct Real-Time Conversations**: Chat threads between tenants and landlords linked to specific rental properties.
- **Multi-Role Simulation**: Toggle between Tenant view (Rahimul Islam) and Landlord view (Kabir Chowdhury) with one click.
- **Direct Inquiries**: Inquire about any property directly from the property details page (`/property?id=X`).

### 4. Physical Visit Appointments (`/appointments`)
- **Visit Scheduling**: Tenants choose preferred dates (morning, afternoon, evening slots) with special visit notes.
- **Landlord Approval Workflow**: Landlords review requests and can **Accept** (status: Confirmed) or **Decline**.
- **Role Filtering**: Filter appointments by `All`, `As Landlord`, or `As Tenant`.

### 5. Standard Bangladeshi Digital Lease Agreements (`/leases`, `/lease-view`)
- **Legal Compliance**: Formatted according to the Transfer of Property Act & Bangladesh Urban Rental Law.
- **Full Legal Document View**: Clear party identification (with NID placeholders), itemized financial tables (rent, service charge, advance deposit), and 11 standard tenancy clauses.
- **4 Signature Sections**: First Party Landlord, Second Party Tenant, Witness 1, and Witness 2.
- **Print / Save as PDF**: Clean print stylesheet for instant physical signing or archival.

### 6. Rent & Utility Split Calculator (`/calculator`)
- **Room Weight Allocation**: Fairly distribute master bed vs attached room rent.
- **Shared Utility Splitting**: Divide shared WASA, Gas, Prepaid Electricity, High-speed WiFi, Maid (খালা), and Waste disposal bills equally or proportionally.
- **Quick Presets**: 1-click template loaders for 3-Bed Bachelor Mess, 2-Bed Shared Flat, and 4-Person Student Mess.
- **Instant Messenger / WhatsApp Export**: 1-click **Copy Text** button that generates a formatted markdown breakdown ready to paste into flat group chats.

---

## 🗂️ Project Structure

```
neerthikana/
├── server.js               # Express application entry point & page routes
├── package.json            # Dependencies & start scripts
├── .env.example            # Environment template
├── .gitignore              # Node modules and sensitive file exclusions
├── config/
│   └── db.js               # MySQL pool with zero-config JSON fallback
├── database/
│   ├── schema.sql          # Complete MySQL relational DDL
│   └── seed.sql            # Master SQL seed dataset (107 homes)
├── routes/
│   ├── properties.js       # Search & total cost filters
│   ├── inventory.js        # Landlord inventory CRUD
│   ├── messages.js         # Chat threads & message delivery
│   ├── appointments.js     # Visit appointment scheduling
│   ├── leases.js           # Digital tenancy agreements
│   └── calculator.js       # Rent & utility split calculations
├── data/
│   ├── initial-data.js     # Seed data for all 64 districts & 107 properties
│   └── store.json          # Persistent JSON store (active when MySQL is offline)
├── public/                 # Static frontend served by Express
│   ├── index.html          # Homepage with total cost search
│   ├── search.html         # Nationwide search with 64-district filter
│   ├── property-details.html # Itemized cost sheet & direct contact actions
│   ├── inventory.html      # Landlord property inventory dashboard
│   ├── property-form.html  # Post property wizard with cost preview
│   ├── messages.html       # In-app chat interface
│   ├── appointments.html   # Visit appointment booking & approval board
│   ├── leases.html         # Lease agreement list & creation
│   ├── lease-view.html     # Formal printable legal lease document
│   ├── calculator.html     # Mess & flatshare split calculator
│   ├── css/
│   │   ├── style.css       # Emerald theme & base styling
│   │   ├── dashboard.css   # Landlord inventory layout
│   │   └── features.css    # Chat, appointments, legal document & calculator styling
│   └── js/
│       ├── app.js          # Homepage logic
│       ├── search.js       # Search engine logic
│       ├── property-details.js # Single property viewer
│       ├── inventory.js    # Inventory table & status management
│       ├── property-form.js # Rental posting wizard
│       ├── messages.js     # Chat threads & interactive role switcher
│       ├── appointments.js # Visit appointments & modal handling
│       ├── leases.js       # Agreement management
│       ├── lease-view.js   # Legal document renderer & print trigger
│       └── calculator.js   # Live split calculation & clipboard generator
```

---

## 🚀 How to Run Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Server
```bash
npm start
```

### 3. Open in Your Web Browser
- **Home & Search**: [http://localhost:3000](http://localhost:3000)
- **Nationwide Search**: [http://localhost:3000/search](http://localhost:3000/search)
- **Tenant-Landlord Chat**: [http://localhost:3000/messages](http://localhost:3000/messages)
- **Visit Appointments**: [http://localhost:3000/appointments](http://localhost:3000/appointments)
- **Lease Agreements**: [http://localhost:3000/leases](http://localhost:3000/leases)
- **Expense Split Calculator**: [http://localhost:3000/calculator](http://localhost:3000/calculator)
- **Landlord Inventory**: [http://localhost:3000/inventory](http://localhost:3000/inventory)

---

## 🗄️ Database Options

1. **Zero-Config Persistent Storage (Default)**: If MySQL is not running, the application seamlessly uses `data/store.json`. All 107 homes and 64 districts work instantly without installing or configuring a database.
2. **MySQL Mode**:
   - Create a database: `CREATE DATABASE neerthikana_db;`
   - Import `database/schema.sql` and `database/seed.sql`.
   - Update `.env` with your DB credentials.
   - Start the server (`npm start`).

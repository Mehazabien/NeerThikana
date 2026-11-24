const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, 'data', 'store.json');
const initialDataPath = path.join(__dirname, 'data', 'initial-data.js');

const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));

console.log(`Checking existing data:`);
console.log(`- Properties: ${store.properties.length}`);
console.log(`- Property Costs: ${store.property_costs.length}`);

// Sample Conversations (Feature 3: Tenant-Landlord Messaging)
const conversations = [
  {
    id: 1,
    property_id: 1,
    tenant_id: 4, // Rahimul Islam
    landlord_id: 1, // Kabir Chowdhury
    created_at: "2026-11-23T10:00:00.000Z",
    updated_at: "2026-11-24T09:30:00.000Z"
  },
  {
    id: 2,
    property_id: 2,
    tenant_id: 4,
    landlord_id: 1,
    created_at: "2026-11-23T14:15:00.000Z",
    updated_at: "2026-11-23T16:00:00.000Z"
  }
];

// Sample Messages
const messages = [
  {
    id: 1,
    conversation_id: 1,
    sender_id: 4,
    sender_role: "tenant",
    sender_name: "Rahimul Islam",
    message_text: "Assalamu Alaikum Kabir Bhai, I saw your 3 BHK flat near Mirpur-10 Metro. Is Titas line gas pressure steady throughout the day?",
    is_read: true,
    created_at: "2026-11-23T10:05:00.000Z"
  },
  {
    id: 2,
    conversation_id: 1,
    sender_id: 1,
    sender_role: "landlord",
    sender_name: "Kabir Chowdhury",
    message_text: "Wa Alaikum Assalam Rahimul Shaheb. Yes, this line has excellent pressure even in morning cooking hours. Building has 24/7 water as well.",
    is_read: true,
    created_at: "2026-11-23T10:20:00.000Z"
  },
  {
    id: 3,
    conversation_id: 1,
    sender_id: 4,
    sender_role: "tenant",
    sender_name: "Rahimul Islam",
    message_text: "That is great to hear. I would like to visit with my family this Friday afternoon. Can we finalize the advance deposit to 2 months?",
    is_read: true,
    created_at: "2026-11-24T09:15:00.000Z"
  },
  {
    id: 4,
    conversation_id: 1,
    sender_id: 1,
    sender_role: "landlord",
    sender_name: "Kabir Chowdhury",
    message_text: "Yes, 2 months advance is fine (৳44,000). Please book a visit appointment through the platform so I can ensure the caretaker shows you around.",
    is_read: false,
    created_at: "2026-11-24T09:30:00.000Z"
  },
  {
    id: 5,
    conversation_id: 2,
    sender_id: 4,
    sender_role: "tenant",
    sender_name: "Rahimul Islam",
    message_text: "Hello Kabir Bhai, does the Uttara Sector 4 flat include dedicated car parking on the ground floor?",
    is_read: true,
    created_at: "2026-11-23T14:15:00.000Z"
  },
  {
    id: 6,
    conversation_id: 2,
    sender_id: 1,
    sender_role: "landlord",
    sender_name: "Kabir Chowdhury",
    message_text: "Yes, one marked indoor parking spot is included in the building service charge.",
    is_read: true,
    created_at: "2026-11-23T16:00:00.000Z"
  }
];

// Sample Visit Appointments (Feature 4: Visit Scheduling)
const visit_appointments = [
  {
    id: 1,
    property_id: 1,
    property_title: "Spacious Family Flat near Mirpur-10 Metro",
    tenant_id: 4,
    tenant_name: "Rahimul Islam",
    tenant_phone: "01671998877",
    landlord_id: 1,
    preferred_date: "2026-11-27",
    time_slot: "afternoon", // morning, afternoon, evening
    status: "accepted", // pending, accepted, declined, completed, cancelled
    tenant_note: "Visiting with family to check sunlight in southern bedrooms and kitchen layout.",
    created_at: "2026-11-24T09:35:00.000Z"
  },
  {
    id: 2,
    property_id: 2,
    property_title: "Modern Lake-View Apartment in Sector 4, Uttara",
    tenant_id: 4,
    tenant_name: "Rahimul Islam",
    tenant_phone: "01671998877",
    landlord_id: 1,
    preferred_date: "2026-11-29",
    time_slot: "morning",
    status: "pending",
    tenant_note: "Want to inspect lake view and car parking entry gate.",
    created_at: "2026-11-24T11:00:00.000Z"
  },
  {
    id: 3,
    property_id: 7,
    property_title: "Male Bachelor Seat / Shared Room near Mirpur-2",
    tenant_id: 4,
    tenant_name: "Tanvir Hasan",
    tenant_phone: "01911332211",
    landlord_id: 1,
    preferred_date: "2026-11-22",
    time_slot: "evening",
    status: "completed",
    tenant_note: "Inspected room cleanliness and high-speed WiFi router setup.",
    created_at: "2026-11-21T15:00:00.000Z"
  }
];

// Sample Lease Agreements (Feature 5: Digital Lease Agreements)
const lease_agreements = [
  {
    id: 1,
    agreement_number: "NT-LEASE-2026-001",
    property_id: 1,
    landlord_id: 1,
    landlord_name: "Kabir Chowdhury",
    landlord_phone: "01711223344",
    landlord_nid: "19822691234567890",
    tenant_id: 4,
    tenant_name: "Rahimul Islam",
    tenant_phone: "01671998877",
    tenant_nid: "19912699876543210",
    start_date: "2026-12-01",
    end_date: "2027-11-30",
    monthly_rent: 22000,
    service_charge: 2500,
    advance_amount: 44000,
    advance_deposit_months: 2,
    notice_period_days: 60,
    payment_due_day: 7,
    special_terms: "1. Rent and service charges must be settled by the 7th of every Gregorian calendar month.\n2. Both tenant and landlord agree to give at least 60 days written notice before termination.\n3. The flat is strictly for family residential use.\n4. No structural alterations or heavy drilling allowed without written permission.\n5. Subletting to third parties without prior consent is prohibited.",
    status: "active", // draft, sent, active, terminated
    created_at: "2026-11-24T10:00:00.000Z"
  },
  {
    id: 2,
    agreement_number: "NT-LEASE-2026-002",
    property_id: 4,
    landlord_id: 2,
    landlord_name: "Nasreen Sultana",
    landlord_phone: "01819334455",
    landlord_nid: "19782691122334455",
    tenant_id: 4,
    tenant_name: "Sabbir Hossain",
    tenant_phone: "01715009988",
    tenant_nid: "19942695566778899",
    start_date: "2027-01-01",
    end_date: "2027-12-31",
    monthly_rent: 18500,
    service_charge: 2000,
    advance_amount: 37000,
    advance_deposit_months: 2,
    notice_period_days: 60,
    payment_due_day: 10,
    special_terms: "1. LPG cylinder replacement is arranged directly by tenant.\n2. Building main gate locks at 11:30 PM for safety.\n3. Maintenance of plumbing fixtures inside the flat is tenant responsibility during tenancy.",
    status: "draft",
    created_at: "2026-11-24T11:30:00.000Z"
  }
];

// Sample Split Calculations (Feature 6: Rent & Utility Split Calculator)
const split_calculations = [
  {
    id: 1,
    title: "Bashundhara R/A Bachelor Mess Split",
    month_year: "November 2026",
    total_rent: 24000,
    utilities_data: {
      wasa_water: 1200,
      gas_bill: 1400, // LPG cylinder
      electricity_prepaid: 2200,
      wifi_internet: 1500,
      maid_khala: 3500,
      waste_cleaning: 600,
      total_utilities: 10400
    },
    roommates: [
      {
        name: "Shakil (Master Bed + Attached Bath)",
        room_rent: 10000,
        utility_share: 3467,
        total_payable: 13467
      },
      {
        name: "Nabil (Common Bed + Balcony)",
        room_rent: 7500,
        utility_share: 3467,
        total_payable: 10967
      },
      {
        name: "Fahim (Single Bed)",
        room_rent: 6500,
        utility_share: 3466,
        total_payable: 9966
      }
    ],
    total_expense: 34400,
    created_at: "2026-11-24T12:00:00.000Z"
  }
];

// Merge into store
store.conversations = conversations;
store.messages = messages;
store.visit_appointments = visit_appointments;
store.lease_agreements = lease_agreements;
store.split_calculations = split_calculations;

// Save to store.json
fs.writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf8');

// Update initial-data.js
const initialDataContent = `/**
 * NeerThikana - Master Nationwide Dataset with Features 1-6
 * Total Properties: ${store.properties.length}
 */
module.exports = ${JSON.stringify(store, null, 2)};
`;
fs.writeFileSync(initialDataPath, initialDataContent, 'utf8');

console.log(`[SUCCESS] Features 3, 4, 5, 6 collections added to store.json & initial-data.js:`);
console.log(`- Properties preserved: ${store.properties.length}`);
console.log(`- Conversations: ${store.conversations.length}`);
console.log(`- Messages: ${store.messages.length}`);
console.log(`- Visit Appointments: ${store.visit_appointments.length}`);
console.log(`- Lease Agreements: ${store.lease_agreements.length}`);
console.log(`- Split Calculations: ${store.split_calculations.length}`);

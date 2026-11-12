# NeerThikana (নীরঠিকানা) 🏡
### Smart Property & Rental Accommodation Management Platform for Bangladesh
**Developed by Team DuoLogic**

---

## 📌 Project Overview
**NeerThikana** is a modern, lightweight rental platform tailored for the Bangladeshi urban housing market (starting with Dhaka). While conventional rental platforms only advertise the raw flat rent, NeerThikana solves the real problem tenants face: surprise utility and maintenance charges. 

NeerThikana clearly highlights:
> **Real Monthly Cost = Monthly Rent + Estimated Utility & Service Charges**

---

## 🗂️ Project Directory Structure
```
neerthikana/
├── index.html            # Main home page structure and semantic markup
├── css/
│   └── style.css         # Modern styling with a clean green-and-white Bangladeshi theme
├── js/
│   ├── listings-data.js  # Dedicated JavaScript sample data file (ready for future database hookup)
│   └── app.js            # Dynamic card rendering, cost calculator, and 3-field search/filter logic
└── README.md             # Documentation and usage instructions
```

---

## 🚀 Key Features in V1.0 (Home Page)
1. **Header & Navigation**:
   - Platform brand: **NeerThikana** with custom icon & subtitle
   - Navigation links: **Home**, **Listings**, **Calculator**, and **Login**
   - Responsive mobile navigation toggle
2. **Hero Section**:
   - Big heading: *"Find your next home, with the real monthly cost"*
   - Subtitle explaining the utility transparency concept
3. **Smart Search Bar**:
   - **Location/Area filter**: Mirpur, Uttara, Dhanmondi, Mohammadpur, Bashundhara, Jatrabari
   - **Rent Range filter**: Under ৳20,000, ৳20,000 - ৳35,000, Above ৳35,000
   - **Number of Bedrooms**: 2 Beds, 3 Beds, 4+ Beds
   - **Search** and **Reset** buttons for live client-side filtering
4. **6 Dhaka Sample Listing Cards**:
   - Mirpur, Uttara, Dhanmondi, Mohammadpur, Bashundhara, Jatrabari
   - Each card displays:
     - Property Title & Neighborhood
     - Bed, Bath, and Size (sqft) specifications
     - Monthly Rent (৳)
     - Estimated Utility Cost (৳)
     - **Highlighted Total Monthly Cost Box (Rent + Utilities in ৳/mo)**
     - "View Details" action button
5. **Footer**:
   - Branded with **NeerThikana** & **Team DuoLogic**
   - Quick navigation links & Dhaka neighborhood shortcuts
6. **Green-and-White Theme**:
   - Emerald forest green (`#0f5132`), mint tint backgrounds (`#f0fdf4`), and crisp white surfaces.

---

## 💻 How to Run and View the Home Page

### Method 1: Open Directly in Any Web Browser (Easiest)
1. Open File Explorer in Windows.
2. Navigate to:
   `C:\Users\jahir\.gemini\antigravity\scratch\neerthikana`
3. Double-click on `index.html` (or right-click -> **Open with** -> Google Chrome / Microsoft Edge / Brave).

### Method 2: Using VS Code Live Server
1. Open the folder `neerthikana` in VS Code.
2. If you have the "Live Server" extension installed, right-click `index.html` and click **"Open with Live Server"**.

### Method 3: Using Python Built-in HTTP Server (Optional)
Run the following command in PowerShell:
```powershell
cd C:\Users\jahir\.gemini\antigravity\scratch\neerthikana
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

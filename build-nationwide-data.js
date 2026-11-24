/**
 * NeerThikana - Nationwide Dataset Generator for Bangladesh
 * Covers ALL 64 Districts with realistic pricing, areas, and utility breakdowns
 */
const fs = require('fs');
const path = require('path');

// Master list of all 64 Districts of Bangladesh grouped by Division
const districtsData = [
  // Dhaka Division (13)
  { district: 'Dhaka', div: 'Dhaka', tier: 'mega', gas: 'titas_line', water: 'wasa_24_7', areas: [
    { thana: 'Mirpur', address: 'Block-C, Section-10, Mirpur', title: 'Spacious Family Flat near Mirpur-10 Metro', cat: 'family', rent: 22000, serv: 2500, gasB: 1080, watB: 720, elcB: 1700, bed: 3, bath: 3, sqft: 1350, lift: 1, bach: 0 },
    { thana: 'Uttara', address: 'Road 7, Sector 4, Uttara', title: 'Modern Lake-View Apartment in Sector 4', cat: 'family', rent: 32000, serv: 3500, gasB: 1080, watB: 800, elcB: 2120, bed: 3, bath: 3, sqft: 1600, lift: 1, bach: 0 },
    { thana: 'Dhanmondi', address: 'Road 8/A, Dhanmondi', title: 'Quiet Family Residence near Dhanmondi Lake', cat: 'family', rent: 45000, serv: 5000, gasB: 1080, watB: 1200, elcB: 3720, bed: 4, bath: 4, sqft: 2100, lift: 1, bach: 0 },
    { thana: 'Mohammadpur', address: 'Ring Road, Mohammadpur', title: 'Sunny Family Home near Japan Garden City', cat: 'family', rent: 18500, serv: 2000, gasB: 1400, watB: 600, elcB: 1500, bed: 2, bath: 2, sqft: 1050, lift: 1, bach: 0 },
    { thana: 'Bashundhara', address: 'Block D, Bashundhara R/A', title: 'Executive Luxury Flat in Block D', cat: 'family', rent: 38000, serv: 4500, gasB: 1080, watB: 900, elcB: 2520, bed: 3, bath: 3, sqft: 1750, lift: 1, bach: 0 },
    { thana: 'Jatrabari', address: 'Shahid Faruk Road, Jatrabari', title: 'Budget-Friendly Flat near Mayor Hanif Flyover', cat: 'family', rent: 14000, serv: 1500, gasB: 1080, watB: 500, elcB: 1420, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 },
    { thana: 'Mirpur', address: 'Section-2, Mirpur', title: 'Male Bachelor Shared Seat near Mirpur-2', cat: 'bachelor_male', rent: 8500, serv: 1200, gasB: 600, watB: 400, elcB: 800, bed: 3, bath: 2, sqft: 1200, lift: 0, bach: 1 },
    { thana: 'Dhanmondi', address: 'Road 15, Dhanmondi', title: 'Female Bachelor Sublet Room in Dhanmondi', cat: 'bachelor_female', rent: 12000, serv: 1800, gasB: 600, watB: 400, elcB: 1200, bed: 1, bath: 1, sqft: 450, lift: 1, bach: 1 },
    { thana: 'Gulshan', address: 'Road 45, Gulshan-2', title: 'High-End Diplomatic Zone Apartment in Gulshan', cat: 'family', rent: 75000, serv: 8000, gasB: 1080, watB: 1500, elcB: 4500, bed: 4, bath: 4, sqft: 2600, lift: 1, bach: 0 },
    { thana: 'Banani', address: 'Block F, Banani', title: 'Corporate Professional Sublet near Kemal Ataturk', cat: 'sublet', rent: 15000, serv: 2000, gasB: 600, watB: 500, elcB: 1400, bed: 1, bath: 1, sqft: 500, lift: 1, bach: 1 },
    { thana: 'Badda', address: 'Middle Badda, Pragati Sarani', title: 'Affordable Flat near Hatirjheel Promenade', cat: 'family', rent: 16000, serv: 1800, gasB: 1080, watB: 600, elcB: 1520, bed: 2, bath: 2, sqft: 980, lift: 1, bach: 0 },
    { thana: 'Old Dhaka', address: 'Wari, Ranking Street', title: 'Heritage Character Home in Historic Wari', cat: 'family', rent: 19000, serv: 1800, gasB: 1080, watB: 600, elcB: 1600, bed: 3, bath: 2, sqft: 1250, lift: 0, bach: 0 },
    { thana: 'Khilgaon', address: 'Block C, Khilgaon Taltola', title: 'Cozy Family Flat near Taltola City Super Market', cat: 'family', rent: 17500, serv: 1800, gasB: 1080, watB: 600, elcB: 1400, bed: 2, bath: 2, sqft: 1020, lift: 1, bach: 0 },
    { thana: 'Lalmatia', address: 'Block E, Lalmatia', title: 'Peaceful Flat near Mohammadpur Kendrio College', cat: 'family', rent: 26000, serv: 2800, gasB: 1080, watB: 700, elcB: 1920, bed: 3, bath: 3, sqft: 1400, lift: 1, bach: 0 },
    { thana: 'Motijheel', address: 'Arambagh, Motijheel', title: 'Centrally Located Commercial Executive Residence', cat: 'family', rent: 21000, serv: 2200, gasB: 1080, watB: 650, elcB: 1650, bed: 2, bath: 2, sqft: 1100, lift: 1, bach: 0 }
  ]},
  { district: 'Gazipur', div: 'Dhaka', tier: 'high', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Joydebpur', address: 'Chowrasta, Joydebpur', title: 'Spacious Industrial Zone Family Flat', cat: 'family', rent: 12500, serv: 1500, gasB: 1080, watB: 400, elcB: 1300, bed: 3, bath: 2, sqft: 1200, lift: 1, bach: 0 },
    { thana: 'Board Bazar', address: 'Near IUT Campus, Board Bazar', title: 'Student & Engineer Bachelor Flat', cat: 'bachelor_male', rent: 7500, serv: 1000, gasB: 600, watB: 350, elcB: 850, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 1 },
    { thana: 'Konabari', address: 'Ambagh Road, Konabari', title: 'Economical Flat for Small Family', cat: 'family', rent: 9000, serv: 1000, gasB: 1080, watB: 300, elcB: 1100, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},
  { district: 'Narayanganj', div: 'Dhaka', tier: 'high', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Chashara', address: 'Bangabandhu Road, Chashara', title: 'Prime City Center Apartment in Chashara', cat: 'family', rent: 16000, serv: 1800, gasB: 1080, watB: 500, elcB: 1500, bed: 3, bath: 2, sqft: 1300, lift: 1, bach: 0 },
    { thana: 'Fatullah', address: 'Dapa Idrakpur, Fatullah', title: 'Comfortable Family Home near Dhaka-Narayanganj Link Road', cat: 'family', rent: 11500, serv: 1200, gasB: 1080, watB: 400, elcB: 1200, bed: 2, bath: 2, sqft: 1000, lift: 0, bach: 0 },
    { thana: 'Siddhirganj', address: 'Signboard, Siddhirganj', title: 'Sublet Room for Working Professional', cat: 'sublet', rent: 5500, serv: 800, gasB: 400, watB: 300, elcB: 700, bed: 1, bath: 1, sqft: 400, lift: 0, bach: 1 }
  ]},
  { district: 'Tangail', div: 'Dhaka', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Tangail Sadar', address: 'Victoria Road, Akur Thakur Para', title: 'Central Town Family Residence in Tangail', cat: 'family', rent: 9500, serv: 1000, gasB: 1300, watB: 350, elcB: 1150, bed: 3, bath: 2, sqft: 1150, lift: 0, bach: 0 }
  ]},
  { district: 'Faridpur', div: 'Dhaka', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Faridpur Sadar', address: 'Goalchamot, Mujib Sarak', title: 'Well-Lit Family Apartment in Goalchamot', cat: 'family', rent: 10000, serv: 1100, gasB: 1300, watB: 400, elcB: 1200, bed: 3, bath: 2, sqft: 1200, lift: 1, bach: 0 }
  ]},
  { district: 'Kishoreganj', div: 'Dhaka', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Kishoreganj Sadar', address: 'Kharampatti, Sadar', title: 'Spacious Residential Flat in Kishoreganj', cat: 'family', rent: 8500, serv: 800, gasB: 1300, watB: 300, elcB: 1000, bed: 2, bath: 2, sqft: 1000, lift: 0, bach: 0 }
  ]},
  { district: 'Manikganj', div: 'Dhaka', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Manikganj Sadar', address: 'Khalpar Road, Manikganj', title: 'Cozy Riverfront Flat in Manikganj', cat: 'family', rent: 8000, serv: 800, gasB: 1300, watB: 300, elcB: 950, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},
  { district: 'Munshiganj', div: 'Dhaka', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Munshiganj Sadar', address: 'Sipahipara, Munshiganj', title: 'Peaceful Family Home near Dhaleshwari', cat: 'family', rent: 8500, serv: 900, gasB: 1300, watB: 350, elcB: 1050, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},
  { district: 'Narsingdi', div: 'Dhaka', tier: 'mid', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Narsingdi Sadar', address: 'Velanagar, Narsingdi', title: 'Convenient Family Flat near Velanagar Bus Stand', cat: 'family', rent: 10500, serv: 1200, gasB: 1080, watB: 350, elcB: 1100, bed: 3, bath: 2, sqft: 1150, lift: 1, bach: 0 }
  ]},
  { district: 'Gopalganj', div: 'Dhaka', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Gopalganj Sadar', address: 'Bank Para, Gopalganj', title: 'Town Center Family Flat in Gopalganj', cat: 'family', rent: 7500, serv: 700, gasB: 1300, watB: 250, elcB: 900, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},
  { district: 'Madaripur', div: 'Dhaka', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Madaripur Sadar', address: 'Puraton Bazar, Madaripur', title: 'Bustling Commercial Zone Flat in Madaripur', cat: 'family', rent: 7000, serv: 650, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 1, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Rajbari', div: 'Dhaka', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Rajbari Sadar', address: 'Sajon Kanda, Rajbari', title: 'Quiet Residential Apartment in Rajbari', cat: 'family', rent: 6500, serv: 600, gasB: 1300, watB: 250, elcB: 800, bed: 2, bath: 2, sqft: 880, lift: 0, bach: 0 }
  ]},
  { district: 'Shariatpur', div: 'Dhaka', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Shariatpur Sadar', address: 'Palong, Shariatpur', title: 'Simple Family Home in Palong', cat: 'family', rent: 6000, serv: 500, gasB: 1300, watB: 250, elcB: 750, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},

  // Chattogram Division (11)
  { district: 'Chattogram', div: 'Chattogram', tier: 'metro', gas: 'titas_line', water: 'wasa_24_7', areas: [
    { thana: 'Agrabad', address: 'Commercial Area, Agrabad', title: 'Executive Port City Flat in Agrabad', cat: 'family', rent: 26000, serv: 3000, gasB: 1080, watB: 800, elcB: 2120, bed: 3, bath: 3, sqft: 1500, lift: 1, bach: 0 },
    { thana: 'Panchlaish', address: 'GEC Circle, Panchlaish', title: 'Modern Living near GEC & Medical College', cat: 'family', rent: 24000, serv: 2800, gasB: 1080, watB: 750, elcB: 1950, bed: 3, bath: 3, sqft: 1400, lift: 1, bach: 0 },
    { thana: 'Khulshi', address: 'South Khulshi R/A', title: 'Luxury Hillside Residence in Khulshi', cat: 'family', rent: 42000, serv: 4500, gasB: 1080, watB: 1000, elcB: 3200, bed: 4, bath: 4, sqft: 2200, lift: 1, bach: 0 },
    { thana: 'Halishahar', address: 'Block H, Halishahar', title: 'Budget Friendly Family Flat in Halishahar', cat: 'family', rent: 15000, serv: 1600, gasB: 1080, watB: 600, elcB: 1400, bed: 3, bath: 2, sqft: 1100, lift: 1, bach: 0 },
    { thana: 'Chawkbazar', address: 'College Road, Chawkbazar', title: 'Student & Bachelor Mess Seat in Chawkbazar', cat: 'bachelor_male', rent: 6500, serv: 900, gasB: 500, watB: 350, elcB: 750, bed: 2, bath: 2, sqft: 800, lift: 0, bach: 1 },
    { thana: 'Nasirabad', address: 'Zakir Hossain Road, Nasirabad', title: 'Sunny Apartment near CDA Avenue', cat: 'family', rent: 22000, serv: 2400, gasB: 1080, watB: 700, elcB: 1800, bed: 3, bath: 2, sqft: 1350, lift: 1, bach: 0 },
    { thana: 'Chandgaon', address: 'Chandgaon R/A, Bahaddarhat', title: 'Peaceful Residential Flat in Chandgaon', cat: 'family', rent: 18000, serv: 2000, gasB: 1080, watB: 650, elcB: 1550, bed: 3, bath: 2, sqft: 1250, lift: 1, bach: 0 },
    { thana: 'Kotwali', address: 'Andarkilla, Kotwali', title: 'City Center Female Sublet in Andarkilla', cat: 'bachelor_female', rent: 8000, serv: 1200, gasB: 500, watB: 400, elcB: 900, bed: 1, bath: 1, sqft: 400, lift: 1, bach: 1 }
  ]},
  { district: "Cox's Bazar", div: 'Chattogram', tier: 'high', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: "Cox's Bazar Sadar", address: 'Kolatoli Road, Hotel Zone', title: 'Beachside Sea Breeze Apartment in Kolatoli', cat: 'family', rent: 22000, serv: 2500, gasB: 1300, watB: 600, elcB: 2100, bed: 3, bath: 3, sqft: 1450, lift: 1, bach: 0 },
    { thana: "Cox's Bazar Sadar", address: 'Laboni Point, Jhawtola', title: 'Sunny Residential Flat near Jhawtola', cat: 'family', rent: 14500, serv: 1500, gasB: 1300, watB: 500, elcB: 1450, bed: 2, bath: 2, sqft: 1050, lift: 1, bach: 0 },
    { thana: "Cox's Bazar Sadar", address: 'Boro Bazar, Sadar', title: 'Sublet Room for Tourism Executive', cat: 'sublet', rent: 6500, serv: 800, gasB: 500, watB: 300, elcB: 800, bed: 1, bath: 1, sqft: 380, lift: 0, bach: 1 }
  ]},
  { district: 'Cumilla', div: 'Chattogram', tier: 'high', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Cumilla Sadar', address: 'Kandirpar, Town Center', title: 'Premium Flat in the Heart of Kandirpar', cat: 'family', rent: 14000, serv: 1600, gasB: 1080, watB: 450, elcB: 1350, bed: 3, bath: 2, sqft: 1300, lift: 1, bach: 0 },
    { thana: 'Cumilla Sadar South', address: 'Tomchom Bridge, Sadar South', title: 'Spacious Family Home near Epz Link Road', cat: 'family', rent: 11000, serv: 1200, gasB: 1080, watB: 400, elcB: 1200, bed: 3, bath: 2, sqft: 1150, lift: 0, bach: 0 },
    { thana: 'Kotwali', address: 'Badurtala, Kotwali', title: 'Bachelor Mess Unit near Victoria College', cat: 'bachelor_male', rent: 6000, serv: 800, gasB: 500, watB: 300, elcB: 700, bed: 2, bath: 1, sqft: 800, lift: 0, bach: 1 }
  ]},
  { district: 'Feni', div: 'Chattogram', tier: 'mid', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Feni Sadar', address: 'Trunk Road, Feni', title: 'Central Family Flat in Trunk Road, Feni', cat: 'family', rent: 11000, serv: 1200, gasB: 1080, watB: 400, elcB: 1150, bed: 3, bath: 2, sqft: 1200, lift: 1, bach: 0 }
  ]},
  { district: 'Brahmanbaria', div: 'Chattogram', tier: 'mid', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Brahmanbaria Sadar', address: 'Mourobia, Medda, Sadar', title: 'Titas Gas Connected Flat in Brahmanbaria', cat: 'family', rent: 10500, serv: 1100, gasB: 1080, watB: 400, elcB: 1100, bed: 3, bath: 2, sqft: 1180, lift: 0, bach: 0 }
  ]},
  { district: 'Noakhali', div: 'Chattogram', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Sudharam', address: 'Maijdee Court, Noakhali', title: 'Family Residence in Maijdee Court', cat: 'family', rent: 9000, serv: 900, gasB: 1300, watB: 350, elcB: 1050, bed: 3, bath: 2, sqft: 1150, lift: 1, bach: 0 }
  ]},
  { district: 'Lakshmipur', div: 'Chattogram', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Lakshmipur Sadar', address: 'Hospital Road, Lakshmipur', title: 'Affordable Town Flat in Lakshmipur', cat: 'family', rent: 7000, serv: 700, gasB: 1300, watB: 300, elcB: 850, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},
  { district: 'Chandpur', div: 'Chattogram', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Chandpur Sadar', address: 'Natun Bazar, River Estuary', title: 'Scenic Riverview Flat in Chandpur Town', cat: 'family', rent: 9500, serv: 1000, gasB: 1300, watB: 350, elcB: 1100, bed: 3, bath: 2, sqft: 1150, lift: 0, bach: 0 }
  ]},
  { district: 'Khagrachhari', div: 'Chattogram', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Khagrachhari Sadar', address: 'Chengi Square, Sadar', title: 'Serene Hillside Apartment in Khagrachhari', cat: 'family', rent: 6500, serv: 600, gasB: 1300, watB: 300, elcB: 800, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Rangamati', div: 'Chattogram', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Rangamati Sadar', address: 'Tabalchhari, Kaptai Lake View', title: 'Lakeside Flat overlooking Kaptai Lake', cat: 'family', rent: 8000, serv: 800, gasB: 1300, watB: 350, elcB: 950, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},
  { district: 'Bandarban', div: 'Chattogram', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Bandarban Sadar', address: 'Balaghata, Sangu River View', title: 'Mountain Valley Flat in Bandarban Town', cat: 'family', rent: 7500, serv: 700, gasB: 1300, watB: 300, elcB: 900, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},

  // Sylhet Division (4)
  { district: 'Sylhet', div: 'Sylhet', tier: 'metro', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Zindabazar', address: 'Jail Road, Zindabazar', title: 'Heart of Sylhet Luxury Flat in Zindabazar', cat: 'family', rent: 25000, serv: 2800, gasB: 1080, watB: 700, elcB: 2020, bed: 3, bath: 3, sqft: 1550, lift: 1, bach: 0 },
    { thana: 'Amberkhana', address: 'Airport Road, Amberkhana', title: 'Modern Family Apartment in Amberkhana', cat: 'family', rent: 20000, serv: 2200, gasB: 1080, watB: 650, elcB: 1750, bed: 3, bath: 2, sqft: 1350, lift: 1, bach: 0 },
    { thana: 'Shahjalal Uposhohor', address: 'Block D, Uposhohor', title: 'Quiet Expat Favorite Flat in Uposhohor', cat: 'family', rent: 28000, serv: 3200, gasB: 1080, watB: 800, elcB: 2200, bed: 4, bath: 3, sqft: 1800, lift: 1, bach: 0 },
    { thana: 'Shibganj', address: 'Tilagarh Road, Shibganj', title: 'University Student Bachelor Accommodation', cat: 'bachelor_male', rent: 6000, serv: 800, gasB: 500, watB: 350, elcB: 750, bed: 2, bath: 1, sqft: 750, lift: 0, bach: 1 },
    { thana: 'Kumarpara', address: 'Noyasarak Road, Kumarpara', title: 'Central Sylhet Sublet for Working Female', cat: 'bachelor_female', rent: 7500, serv: 1000, gasB: 500, watB: 350, elcB: 850, bed: 1, bath: 1, sqft: 420, lift: 1, bach: 1 }
  ]},
  { district: 'Moulvibazar', div: 'Sylhet', tier: 'mid', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Sreemangal', address: 'Tea Resort Area, Sreemangal', title: 'Tea Capital Serene Flat in Sreemangal', cat: 'family', rent: 11000, serv: 1200, gasB: 1080, watB: 400, elcB: 1120, bed: 3, bath: 2, sqft: 1200, lift: 0, bach: 0 }
  ]},
  { district: 'Habiganj', div: 'Sylhet', tier: 'mid', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Habiganj Sadar', address: 'Shayestanagar, Habiganj', title: 'Spacious Residential Flat in Shayestanagar', cat: 'family', rent: 9000, serv: 900, gasB: 1080, watB: 350, elcB: 1050, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},
  { district: 'Sunamganj', div: 'Sylhet', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Sunamganj Sadar', address: 'Haor View, Hason Raja Road', title: 'Haor Basin Town Home in Sunamganj', cat: 'family', rent: 6500, serv: 600, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 0 }
  ]},

  // Rajshahi Division (8)
  { district: 'Rajshahi', div: 'Rajshahi', tier: 'metro', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Boalia', address: 'Shaheb Bazar, Boalia', title: 'Clean City Center Flat in Shaheb Bazar', cat: 'family', rent: 15000, serv: 1600, gasB: 1300, watB: 450, elcB: 1450, bed: 3, bath: 2, sqft: 1300, lift: 1, bach: 0 },
    { thana: 'Motihar', address: 'Near RU Campus, Kazla', title: 'Rajshahi University Student Bachelor Flat', cat: 'bachelor_male', rent: 5500, serv: 700, gasB: 500, watB: 300, elcB: 700, bed: 2, bath: 1, sqft: 750, lift: 0, bach: 1 },
    { thana: 'Rajpara', address: 'Medical College Road, Laxmipur', title: 'Doctor & Family Apartment near RMCH', cat: 'family', rent: 13500, serv: 1400, gasB: 1300, watB: 400, elcB: 1300, bed: 3, bath: 2, sqft: 1200, lift: 1, bach: 0 },
    { thana: 'Padma Residential', address: 'Padma River View Road', title: 'Fresh Breeze Padma Riverfront Apartment', cat: 'family', rent: 18000, serv: 2000, gasB: 1300, watB: 500, elcB: 1600, bed: 3, bath: 3, sqft: 1450, lift: 1, bach: 0 }
  ]},
  { district: 'Bogura', div: 'Rajshahi', tier: 'high', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Bogura Sadar', address: 'Jaleshwaritola, Bogura', title: 'Commercial Capital of North Bengal Flat', cat: 'family', rent: 13000, serv: 1500, gasB: 1080, watB: 450, elcB: 1370, bed: 3, bath: 2, sqft: 1250, lift: 1, bach: 0 },
    { thana: 'Bogura Sadar', address: 'Satmatha, Sherpur Road', title: 'Central Bogura Business District Apartment', cat: 'family', rent: 11000, serv: 1200, gasB: 1080, watB: 400, elcB: 1200, bed: 2, bath: 2, sqft: 1050, lift: 0, bach: 0 }
  ]},
  { district: 'Pabna', div: 'Rajshahi', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Pabna Sadar', address: 'Abdul Hamid Road, Pabna', title: 'Quiet Family Home in Pabna Town', cat: 'family', rent: 8500, serv: 850, gasB: 1300, watB: 300, elcB: 1050, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},
  { district: 'Sirajganj', div: 'Rajshahi', tier: 'mid', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Sirajganj Sadar', address: 'S.S. Road, Sirajganj', title: 'Jamuna Bridge Connected Family Flat', cat: 'family', rent: 8000, serv: 800, gasB: 1080, watB: 300, elcB: 920, bed: 2, bath: 2, sqft: 1000, lift: 0, bach: 0 }
  ]},
  { district: 'Natore', div: 'Rajshahi', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Natore Sadar', address: 'Kanaikhali, Natore', title: 'Historic Bonolata Country Flat in Natore', cat: 'family', rent: 7500, serv: 750, gasB: 1300, watB: 300, elcB: 950, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},
  { district: 'Naogaon', div: 'Rajshahi', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Naogaon Sadar', address: 'Chawkdev, Naogaon', title: 'Agricultural Hub Family Flat in Naogaon', cat: 'family', rent: 7000, serv: 700, gasB: 1300, watB: 280, elcB: 920, bed: 2, bath: 2, sqft: 920, lift: 0, bach: 0 }
  ]},
  { district: 'Chapainawabganj', div: 'Rajshahi', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Nawabganj Sadar', address: 'Shantimor, Chapainawabganj', title: 'Mango Capital Quiet Apartment', cat: 'family', rent: 6500, serv: 600, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 1, sqft: 880, lift: 0, bach: 0 }
  ]},
  { district: 'Joypurhat', div: 'Rajshahi', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Joypurhat Sadar', address: 'Station Road, Joypurhat', title: 'Economical Family Flat near Railway Station', cat: 'family', rent: 6000, serv: 550, gasB: 1300, watB: 250, elcB: 800, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},

  // Khulna Division (10)
  { district: 'Khulna', div: 'Khulna', tier: 'metro', gas: 'lpg_cylinder', water: 'wasa_24_7', areas: [
    { thana: 'Sonadanga', address: 'Mujgunni R/A, Sonadanga', title: 'Prime Residential Living in Sonadanga', cat: 'family', rent: 16000, serv: 1800, gasB: 1300, watB: 500, elcB: 1600, bed: 3, bath: 2, sqft: 1350, lift: 1, bach: 0 },
    { thana: 'Boyra', address: 'Boyra Main Road, Khulna', title: 'Convenient Family Flat near Boyra College', cat: 'family', rent: 13000, serv: 1400, gasB: 1300, watB: 450, elcB: 1350, bed: 3, bath: 2, sqft: 1200, lift: 0, bach: 0 },
    { thana: 'Khalishpur', address: 'Housing Estate, Khalishpur', title: 'Affordable Industrial Hub Flat in Khalishpur', cat: 'family', rent: 9500, serv: 1000, gasB: 1300, watB: 400, elcB: 1100, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 },
    { thana: 'Shibbari', address: 'Shibbari Mor, KDA Avenue', title: 'Central City Bachelor Mess Seat', cat: 'bachelor_male', rent: 5000, serv: 700, gasB: 500, watB: 300, elcB: 700, bed: 2, bath: 1, sqft: 700, lift: 0, bach: 1 }
  ]},
  { district: 'Jashore', div: 'Khulna', tier: 'high', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Jashore Sadar', address: 'Chowrasta, Garikhana Road', title: 'Premier Commercial City Flat in Jashore', cat: 'family', rent: 11500, serv: 1300, gasB: 1300, watB: 400, elcB: 1200, bed: 3, bath: 2, sqft: 1200, lift: 1, bach: 0 }
  ]},
  { district: 'Kushtia', div: 'Khulna', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Kushtia Sadar', address: 'NS Road, Majampur, Kushtia', title: 'Lalon Cultural Hub Family Residence', cat: 'family', rent: 10000, serv: 1100, gasB: 1300, watB: 350, elcB: 1150, bed: 3, bath: 2, sqft: 1150, lift: 0, bach: 0 }
  ]},
  { district: 'Satkhira', div: 'Khulna', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Satkhira Sadar', address: 'Palashpole, Satkhira', title: 'Sundarbans Gateway Family Flat in Satkhira', cat: 'family', rent: 7500, serv: 750, gasB: 1300, watB: 300, elcB: 950, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},
  { district: 'Bagerhat', div: 'Khulna', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Bagerhat Sadar', address: 'Khan Jahan Ali Road, Bagerhat', title: 'Historic Heritage Town Flat in Bagerhat', cat: 'family', rent: 6500, serv: 650, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 1, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Chuadanga', div: 'Khulna', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Chuadanga Sadar', address: 'Court Road, Chuadanga', title: 'Town Center Cozy Flat in Chuadanga', cat: 'family', rent: 6500, serv: 600, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Meherpur', div: 'Khulna', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Meherpur Sadar', address: 'Mujibnagar Sarak, Meherpur', title: 'First Capital Heritage Flat in Meherpur', cat: 'family', rent: 5500, serv: 500, gasB: 1300, watB: 200, elcB: 700, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},
  { district: 'Narail', div: 'Khulna', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Narail Sadar', address: 'Rupganj, Chitra River Road', title: 'Riverside Scenic Home in Narail', cat: 'family', rent: 5800, serv: 550, gasB: 1300, watB: 200, elcB: 750, bed: 2, bath: 1, sqft: 860, lift: 0, bach: 0 }
  ]},
  { district: 'Magura', div: 'Khulna', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Magura Sadar', address: 'Dhaka Road, Magura', title: 'Convenient Highway Connected Flat in Magura', cat: 'family', rent: 6000, serv: 600, gasB: 1300, watB: 220, elcB: 780, bed: 2, bath: 2, sqft: 880, lift: 0, bach: 0 }
  ]},
  { district: 'Jhenaidah', div: 'Khulna', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Jhenaidah Sadar', address: 'Post Office Mor, Jhenaidah', title: 'Spacious Family Living in Jhenaidah Sadar', cat: 'family', rent: 7500, serv: 750, gasB: 1300, watB: 280, elcB: 920, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},

  // Barishal Division (6)
  { district: 'Barishal', div: 'Barishal', tier: 'high', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Kotwali', address: 'Sadat Road, Band Road', title: 'Kirtankhola Riverfront Apartment in Barishal', cat: 'family', rent: 14000, serv: 1600, gasB: 1300, watB: 450, elcB: 1450, bed: 3, bath: 2, sqft: 1300, lift: 1, bach: 0 },
    { thana: 'Barishal Sadar', address: 'Natun Bazar, Oxford Mission Road', title: 'Peaceful Family Flat in Natun Bazar', cat: 'family', rent: 10500, serv: 1200, gasB: 1300, watB: 400, elcB: 1200, bed: 2, bath: 2, sqft: 1050, lift: 0, bach: 0 }
  ]},
  { district: 'Patuakhali', div: 'Barishal', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Patuakhali Sadar', address: 'Southend Road, Kuakata Gateway', title: 'Kuakata Coastal Hub Flat in Patuakhali', cat: 'family', rent: 8000, serv: 800, gasB: 1300, watB: 300, elcB: 1000, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},
  { district: 'Bhola', div: 'Barishal', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Bhola Sadar', address: 'Ghazipur Road, Ukil Para, Bhola', title: 'Island City Tranquil Home in Bhola', cat: 'family', rent: 7000, serv: 700, gasB: 1300, watB: 250, elcB: 900, bed: 2, bath: 2, sqft: 950, lift: 0, bach: 0 }
  ]},
  { district: 'Pirojpur', div: 'Barishal', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Pirojpur Sadar', address: 'Baleshwar River Road, Pirojpur', title: 'Guava Market Region Residence in Pirojpur', cat: 'family', rent: 6500, serv: 650, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 1, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Barguna', div: 'Barishal', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Barguna Sadar', address: 'Payra River View, Barguna', title: 'Riverside Cozy Apartment in Barguna', cat: 'family', rent: 6000, serv: 600, gasB: 1300, watB: 200, elcB: 800, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},
  { district: 'Jhalokati', div: 'Barishal', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Jhalokati Sadar', address: 'Sugandha River Bank, Jhalokati', title: 'Sweet Heritage Town Home in Jhalokati', cat: 'family', rent: 5800, serv: 550, gasB: 1300, watB: 200, elcB: 770, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},

  // Rangpur Division (8)
  { district: 'Rangpur', div: 'Rangpur', tier: 'high', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Kotwali', address: 'Jajhkort Road, Modern Mor', title: 'Divisional City Center Flat in Rangpur', cat: 'family', rent: 12500, serv: 1400, gasB: 1300, watB: 400, elcB: 1300, bed: 3, bath: 2, sqft: 1250, lift: 1, bach: 0 },
    { thana: 'Rangpur Sadar', address: 'Medical Purbo Gate, Dhap', title: 'Medical College Zone Bachelor Flat', cat: 'bachelor_male', rent: 4800, serv: 600, gasB: 500, watB: 250, elcB: 650, bed: 2, bath: 1, sqft: 700, lift: 0, bach: 1 }
  ]},
  { district: 'Dinajpur', div: 'Rangpur', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Dinajpur Sadar', address: 'Goneshtola, Dinajpur', title: 'Spacious Residential Home in Dinajpur Sadar', cat: 'family', rent: 9000, serv: 950, gasB: 1300, watB: 350, elcB: 1100, bed: 3, bath: 2, sqft: 1150, lift: 0, bach: 0 }
  ]},
  { district: 'Gaibandha', div: 'Rangpur', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Gaibandha Sadar', address: 'D.B. Road, Gaibandha', title: 'Peaceful Family Flat in Gaibandha', cat: 'family', rent: 6200, serv: 600, gasB: 1300, watB: 250, elcB: 800, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Kurigram', div: 'Rangpur', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Kurigram Sadar', address: 'Dharla Bridge Road, Kurigram', title: 'Northern Border Town Flat in Kurigram', cat: 'family', rent: 5800, serv: 550, gasB: 1300, watB: 200, elcB: 750, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},
  { district: 'Lalmonirhat', div: 'Rangpur', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Lalmonirhat Sadar', address: 'Mission Mor, Lalmonirhat', title: 'Quiet Railway Heritage Town Flat', cat: 'family', rent: 5500, serv: 500, gasB: 1300, watB: 200, elcB: 700, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]},
  { district: 'Nilphamari', div: 'Rangpur', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Saidpur', address: 'Cantt Road, Saidpur, Nilphamari', title: 'Airport City Modern Residence in Saidpur', cat: 'family', rent: 9500, serv: 1000, gasB: 1300, watB: 350, elcB: 1100, bed: 3, bath: 2, sqft: 1200, lift: 0, bach: 0 }
  ]},
  { district: 'Panchagarh', div: 'Rangpur', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Panchagarh Sadar', address: 'Himalayan View Road, Tetulia Highway', title: 'Northernmost Himalayan View Home in Panchagarh', cat: 'family', rent: 6500, serv: 600, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Thakurgaon', div: 'Rangpur', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Thakurgaon Sadar', address: 'Hazipara, Thakurgaon', title: 'Cozy Family Living in Hazipara, Thakurgaon', cat: 'family', rent: 6000, serv: 550, gasB: 1300, watB: 220, elcB: 780, bed: 2, bath: 1, sqft: 870, lift: 0, bach: 0 }
  ]},

  // Mymensingh Division (4)
  { district: 'Mymensingh', div: 'Mymensingh', tier: 'high', gas: 'titas_line', water: 'deep_tubewell', areas: [
    { thana: 'Mymensingh Sadar', address: 'Ganginar Par, Notun Bazar', title: 'Prime Divisional City Center Flat in Mymensingh', cat: 'family', rent: 13500, serv: 1500, gasB: 1080, watB: 450, elcB: 1350, bed: 3, bath: 2, sqft: 1300, lift: 1, bach: 0 },
    { thana: 'Mymensingh Sadar', address: 'Near BAU Campus, Shehara', title: 'Agricultural University Zone Bachelor Mess', cat: 'bachelor_male', rent: 5200, serv: 700, gasB: 500, watB: 300, elcB: 700, bed: 2, bath: 1, sqft: 750, lift: 0, bach: 1 }
  ]},
  { district: 'Jamalpur', div: 'Mymensingh', tier: 'mid', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Jamalpur Sadar', address: 'Station Road, Jamalpur', title: 'Town Center Family Apartment in Jamalpur', cat: 'family', rent: 8000, serv: 850, gasB: 1300, watB: 300, elcB: 1000, bed: 3, bath: 2, sqft: 1100, lift: 0, bach: 0 }
  ]},
  { district: 'Netrokona', div: 'Mymensingh', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Netrokona Sadar', address: 'Moktarpara, Netrokona', title: 'Haor Border Folk Cultural Hub Residence', cat: 'family', rent: 6500, serv: 650, gasB: 1300, watB: 250, elcB: 850, bed: 2, bath: 2, sqft: 900, lift: 0, bach: 0 }
  ]},
  { district: 'Sherpur', div: 'Mymensingh', tier: 'low', gas: 'lpg_cylinder', water: 'deep_tubewell', areas: [
    { thana: 'Sherpur Sadar', address: 'Garo Hills Foothills, Sherpur', title: 'Hill View Tranquil Apartment in Sherpur', cat: 'family', rent: 5800, serv: 550, gasB: 1300, watB: 200, elcB: 750, bed: 2, bath: 1, sqft: 850, lift: 0, bach: 0 }
  ]}
];

// Curated high-res apartment image pool
const imagePool = [
  "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1560185127-6ed189bf02f4?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1574362848149-11496d93a7c7?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=800&q=80"
];

// Compile properties, costs, and photos
const properties = [];
const property_costs = [];
const property_photos = [];

let idCounter = 1;

districtsData.forEach(distObj => {
  distObj.areas.forEach((area, idx) => {
    const propId = idCounter++;
    const landlordId = (propId % 3) + 1;
    const photoUrl = imagePool[(propId - 1) % imagePool.length];

    const prop = {
      id: propId,
      landlord_id: landlordId,
      district: distObj.district,
      thana: area.thana,
      area_address: `${area.address}, ${distObj.district}`,
      title: area.title,
      description: `Well-ventilated rental property in ${area.thana}, ${distObj.district}. Verified utility connectivity with transparent monthly costs. Safe residential surroundings close to schools, bazaars, and transport links.`,
      category: area.cat,
      size_sqft: area.sqft,
      bedrooms: area.bed,
      bathrooms: area.bath,
      balconies: Math.max(1, area.bed - 1),
      floor_number: Math.floor(Math.random() * 4) + 2,
      total_floors: 6,
      has_lift: area.lift,
      gas_type: distObj.gas,
      water_supply: distObj.water,
      electricity_type: 'prepaid',
      generator_backup: area.lift ? 'partial' : 'none',
      bachelor_allowed: area.bach,
      status: 'available',
      available_from: '2026-12-01',
      created_at: new Date(Date.now() - propId * 3600000).toISOString()
    };

    const totalCost = area.rent + area.serv + area.gasB + area.watB + area.elcB;

    const cost = {
      id: propId,
      property_id: propId,
      base_rent: area.rent,
      service_charge: area.serv,
      est_gas_bill: area.gasB,
      est_water_bill: area.watB,
      est_electricity_bill: area.elcB,
      advance_deposit_months: 2,
      total_monthly_cost: totalCost
    };

    const photo = {
      id: propId,
      property_id: propId,
      photo_url: photoUrl,
      is_cover: 1,
      created_at: new Date().toISOString()
    };

    properties.push(prop);
    property_costs.push(cost);
    property_photos.push(photo);
  });
});

const users = [
  { id: 1, full_name: "Kabir Chowdhury", email: "kabir@dhakahomes.com", phone: "01711223344", role: "landlord" },
  { id: 2, full_name: "Nasreen Sultana", email: "nasreen@dhakahomes.com", phone: "01819334455", role: "landlord" },
  { id: 3, full_name: "Tanvir Ahmed", email: "tanvir@dhakahomes.com", phone: "01912445566", role: "landlord" },
  { id: 4, full_name: "Rahimul Islam (Tenant)", email: "rahim@gmail.com", phone: "01671998877", role: "tenant" }
];

const masterData = {
  users,
  properties,
  property_costs,
  property_photos
};

// Write initial-data.js
const initialDataJsContent = `/**
 * NeerThikana - Master Nationwide Dataset for Bangladesh
 * Covers ALL 64 Districts with itemized utility costs
 * Total Properties: ${properties.length}
 */
module.exports = ${JSON.stringify(masterData, null, 2)};
`;

fs.writeFileSync(path.join(__dirname, 'data', 'initial-data.js'), initialDataJsContent, 'utf8');
fs.writeFileSync(path.join(__dirname, 'data', 'store.json'), JSON.stringify(masterData, null, 2), 'utf8');

console.log(`[GENERATOR SUCCESS]`);
console.log(`- Total Homes Generated: ${properties.length}`);
const uniqueDistricts = [...new Set(properties.map(p => p.district))];
console.log(`- Unique Districts Covered: ${uniqueDistricts.length} of 64`);
console.log(`- Dhaka Listings Count: ${properties.filter(p => p.district === 'Dhaka').length}`);
console.log(`- Chattogram Listings Count: ${properties.filter(p => p.district === 'Chattogram').length}`);
console.log(`- File written to data/initial-data.js and data/store.json successfully.`);

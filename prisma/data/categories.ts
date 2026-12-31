// ============================================================
// PRODUCT CATEGORY HIERARCHY (22 main categories + subcategories)
// Icons are emoji shown on the homepage tiles; each matches its
// category description and is unique across the set.
// Admins can change any icon from Admin > Categories (takes
// effect on the homepage immediately — DB-first rendering).
// ============================================================

export interface CategorySeed {
  name: string;
  slug: string;
  icon: string;
  children: { name: string; slug: string }[];
}

export const CATEGORIES: CategorySeed[] = [
  {
    name: "Engine Parts", slug: "engine-parts", icon: "⚙️",
    children: [
      { name: "Engine Assemblies", slug: "engine-assemblies" },
      { name: "Cylinder Heads", slug: "cylinder-heads" },
      { name: "Pistons & Rings", slug: "pistons-rings" },
      { name: "Gaskets & Seals", slug: "gaskets-seals" },
      { name: "Timing Belts & Chains", slug: "timing-belts-chains" },
      { name: "Turbochargers", slug: "turbochargers" },
      { name: "Oil Pumps", slug: "oil-pumps" },
      { name: "Engine Mounts", slug: "engine-mounts" },
      { name: "Crankshafts & Camshafts", slug: "crankshafts-camshafts" },
    ],
  },
  {
    name: "Transmission & Gearbox", slug: "transmission-gearbox", icon: "🔄",
    children: [
      { name: "Gearbox Assemblies", slug: "gearbox-assemblies" },
      { name: "Clutch Assemblies", slug: "clutch-assemblies" },
      { name: "Flywheels", slug: "flywheels" },
      { name: "Gear Linkage", slug: "gear-linkage" },
      { name: "Differentials", slug: "differentials" },
      { name: "Transfer Cases", slug: "transfer-cases" },
      { name: "Drive Shafts", slug: "drive-shafts" },
    ],
  },
  {
    name: "Suspension & Steering", slug: "suspension-steering", icon: "🌀", // spiral = coil spring
    children: [
      { name: "Shock Absorbers", slug: "shock-absorbers" },
      { name: "Coil Springs & Leaf Springs", slug: "springs" },
      { name: "Control Arms", slug: "control-arms" },
      { name: "Ball Joints", slug: "ball-joints" },
      { name: "Bushings", slug: "bushings" },
      { name: "Steering Racks", slug: "steering-racks" },
      { name: "Tie Rods", slug: "tie-rods" },
      { name: "Wheel Bearings & Hubs", slug: "wheel-bearings-hubs" },
    ],
  },
  {
    name: "Braking System", slug: "braking-system", icon: "🛑",
    children: [
      { name: "Brake Pads", slug: "brake-pads" },
      { name: "Brake Discs & Drums", slug: "brake-discs-drums" },
      { name: "Brake Calipers", slug: "brake-calipers" },
      { name: "Master Cylinders", slug: "master-cylinders" },
      { name: "Brake Boosters", slug: "brake-boosters" },
      { name: "Brake Hoses & Lines", slug: "brake-hoses-lines" },
      { name: "ABS Sensors & Pumps", slug: "abs-sensors-pumps" },
      { name: "Handbrake Components", slug: "handbrake-components" },
    ],
  },
  {
    name: "Electrical Components", slug: "electrical-components", icon: "⚡",
    children: [
      { name: "Alternators", slug: "alternators" },
      { name: "Starter Motors", slug: "starter-motors" },
      { name: "Ignition Coils", slug: "ignition-coils" },
      { name: "Spark Plugs", slug: "spark-plugs" },
      { name: "ECUs & Sensors", slug: "ecus-sensors" },
      { name: "Wiring Harnesses", slug: "wiring-harnesses" },
      { name: "Window Regulators & Motors", slug: "window-regulators-motors" },
      { name: "Switches & Relays", slug: "switches-relays" },
    ],
  },
  {
    name: "Body Parts", slug: "body-parts", icon: "🚗",
    children: [
      { name: "Bumpers", slug: "bumpers" },
      { name: "Bonnets", slug: "bonnets" },
      { name: "Doors", slug: "doors" },
      { name: "Fenders & Quarter Panels", slug: "fenders-panels" },
      { name: "Grilles", slug: "grilles" },
      { name: "Boot Lids", slug: "boot-lids" },
      { name: "Mirrors", slug: "mirrors" },
      { name: "Chassis & Frames", slug: "chassis-frames" },
      { name: "Windscreen & Glass", slug: "windscreen-glass" },
    ],
  },
  {
    name: "Interior Parts", slug: "interior-parts", icon: "🪑",
    children: [
      { name: "Seats", slug: "seats" },
      { name: "Dashboards", slug: "dashboards" },
      { name: "Centre Consoles", slug: "centre-consoles" },
      { name: "Door Trims", slug: "door-trims" },
      { name: "Headliners", slug: "headliners" },
      { name: "Floor Mats & Carpets", slug: "floor-mats" },
      { name: "Seat Covers", slug: "seat-covers" },
    ],
  },
  {
    name: "Cooling System", slug: "cooling-system", icon: "🌡️", // temperature control (distinct from AC ❄️)
    children: [
      { name: "Radiators", slug: "radiators" },
      { name: "Water Pumps", slug: "water-pumps" },
      { name: "Thermostats", slug: "thermostats" },
      { name: "Cooling Fans", slug: "cooling-fans" },
      { name: "Intercoolers", slug: "intercoolers" },
      { name: "Hoses & Clamps", slug: "hoses-clamps" },
      { name: "Overflow & Expansion Tanks", slug: "overflow-tanks" },
    ],
  },
  {
    name: "Fuel System", slug: "fuel-system", icon: "⛽",
    children: [
      { name: "Fuel Pumps", slug: "fuel-pumps" },
      { name: "Injectors", slug: "injectors" },
      { name: "Fuel Rails & Regulators", slug: "fuel-rails-regulators" },
      { name: "Fuel Tanks", slug: "fuel-tanks" },
      { name: "Throttle Bodies", slug: "throttle-bodies" },
      { name: "Carburettors", slug: "carburettors" },
    ],
  },
  {
    name: "Exhaust System", slug: "exhaust-system", icon: "💨",
    children: [
      { name: "Exhaust Manifolds", slug: "exhaust-manifolds" },
      { name: "Catalytic Converters", slug: "catalytic-converters" },
      { name: "Diesel Particulate Filters", slug: "dpf" },
      { name: "Mufflers", slug: "mufflers" },
      { name: "Exhaust Pipes", slug: "exhaust-pipes" },
    ],
  },
  {
    name: "Clutch Components", slug: "clutch-components", icon: "🔘", // round clutch disc
    children: [
      { name: "Clutch Plates", slug: "clutch-plates" },
      { name: "Pressure Plates", slug: "pressure-plates" },
      { name: "Release Bearings", slug: "release-bearings" },
      { name: "Clutch Master & Slave Cylinders", slug: "clutch-cylinders" },
    ],
  },
  {
    name: "Wheels, Rims & Tyres", slug: "wheels-rims-tyres", icon: "🛞",
    children: [
      { name: "Tyres", slug: "tyres" },
      { name: "Rims & Mag Wheels", slug: "rims" },
      { name: "Wheel Nuts & Bolts", slug: "wheel-nuts-bolts" },
      { name: "Spare Wheel Carriers", slug: "spare-wheel-carriers" },
      { name: "Hubcaps & Covers", slug: "hubcaps" },
    ],
  },
  {
    name: "Batteries", slug: "batteries", icon: "🔋",
    children: [
      { name: "Car Batteries", slug: "car-batteries" },
      { name: "Truck & Bus Batteries", slug: "truck-batteries" },
      { name: "Battery Terminals & Clamps", slug: "battery-terminals" },
      { name: "Solar & Deep Cycle Batteries", slug: "deep-cycle-batteries" },
    ],
  },
  {
    name: "Lights & Lighting", slug: "lights-lighting", icon: "💡",
    children: [
      { name: "Headlights", slug: "headlights" },
      { name: "Tail Lights", slug: "tail-lights" },
      { name: "Fog Lights", slug: "fog-lights" },
      { name: "Indicator Lamps", slug: "indicator-lamps" },
      { name: "Interior Lights", slug: "interior-lights" },
      { name: "LED Light Bars", slug: "led-light-bars" },
      { name: "Spotlights", slug: "spotlights" },
    ],
  },
  {
    name: "Air Conditioning", slug: "air-conditioning", icon: "❄️",
    children: [
      { name: "Compressors", slug: "ac-compressors" },
      { name: "Condensers", slug: "ac-condensers" },
      { name: "Evaporators", slug: "ac-evaporators" },
      { name: "Blower Motors", slug: "blower-motors" },
      { name: "AC Hoses & Pipes", slug: "ac-hoses" },
      { name: "Refrigerant", slug: "refrigerant" },
    ],
  },
  {
    name: "Filters & Lubricants", slug: "filters-lubricants", icon: "🛢️",
    children: [
      { name: "Oil Filters", slug: "oil-filters" },
      { name: "Air Filters", slug: "air-filters" },
      { name: "Fuel Filters", slug: "fuel-filters" },
      { name: "Cabin Filters", slug: "cabin-filters" },
      { name: "Engine Oil", slug: "engine-oil" },
      { name: "Gearbox Oil", slug: "gearbox-oil" },
      { name: "Greases & Additives", slug: "greases-additives" },
      { name: "Hydraulic Fluids", slug: "hydraulic-fluids" },
    ],
  },
  {
    name: "Accessories", slug: "accessories", icon: "✨",
    children: [
      { name: "Bull Bars & Canopies", slug: "bull-bars-canopies" },
      { name: "Tow Bars", slug: "tow-bars" },
      { name: "Roof Racks", slug: "roof-racks" },
      { name: "Dashcams & Electronics", slug: "dashcams" },
      { name: "Audio Systems", slug: "audio-systems" },
      { name: "Phone Mounts & Chargers", slug: "phone-mounts-chargers" },
      { name: "Floor Liners & Boots", slug: "floor-liners" },
      { name: "Number Plates & Frames", slug: "number-plates" },
    ],
  },
  {
    name: "Tools & Workshop Equipment", slug: "tools-equipment", icon: "🔧",
    children: [
      { name: "Hand Tools", slug: "hand-tools" },
      { name: "Power Tools", slug: "power-tools" },
      { name: "Jacks & Stands", slug: "jacks-stands" },
      { name: "Diagnostic Scanners", slug: "diagnostic-scanners" },
      { name: "Air Compressors", slug: "air-compressors" },
      { name: "Tool Boxes", slug: "tool-boxes" },
      { name: "Workshop Machines", slug: "workshop-machines" },
    ],
  },
  {
    name: "4x4 & Off-Road Parts", slug: "4x4-offroad", icon: "⛰️",
    children: [
      { name: "Lift Kits", slug: "lift-kits" },
      { name: "Snorkels", slug: "snorkels" },
      { name: "Winches", slug: "winches" },
      { name: "Off-road Tyres", slug: "offroad-tyres" },
      { name: "Diff Locks", slug: "diff-locks" },
      { name: "Recovery Equipment", slug: "recovery-equipment" },
    ],
  },
  {
    name: "Motorcycle Parts", slug: "motorcycle-parts", icon: "🏍️",
    children: [
      { name: "Engine Parts", slug: "moto-engine-parts" },
      { name: "Chains & Sprockets", slug: "chains-sprockets" },
      { name: "Brakes", slug: "moto-brakes" },
      { name: "Tyres & Tubes", slug: "moto-tyres" },
      { name: "Electrical", slug: "moto-electrical" },
      { name: "Body & Fairings", slug: "moto-body" },
    ],
  },
  {
    name: "Truck & Bus Parts", slug: "truck-bus-parts", icon: "🚚",
    children: [
      { name: "Air Brake Components", slug: "air-brake-components" },
      { name: "Leaf Springs", slug: "truck-leaf-springs" },
      { name: "Fifth Wheel Couplings", slug: "fifth-wheel-couplings" },
      { name: "Truck Batteries", slug: "truck-bus-batteries" },
      { name: "Cab Parts", slug: "truck-cab-parts" },
      { name: "Axles & Suspensions", slug: "truck-axles-suspensions" },
      { name: "Tachographs", slug: "tachographs" },
    ],
  },
  {
    name: "Agricultural & Plant Machinery Parts", slug: "agricultural-plant-parts", icon: "🚜",
    children: [
      { name: "Tractor Parts", slug: "tractor-parts" },
      { name: "Implements Parts", slug: "implements-parts" },
      { name: "Hydraulic Components", slug: "plant-hydraulics" },
      { name: "Undercarriage Parts", slug: "undercarriage-parts" },
      { name: "Final Drives", slug: "final-drives" },
      { name: "Plant Filters", slug: "plant-filters" },
    ],
  },
];

// ============================================================
// SERVICE CATEGORIES (booking system) with per-category commission
// ============================================================

export const SERVICE_CATEGORIES: { name: string; slug: string; icon: string; description: string; commissionPct: number }[] = [
  { name: "Engine Repair", slug: "engine-repair", icon: "Cog", description: "Full engine rebuilds, head gaskets, timing and major engine work.", commissionPct: 10 },
  { name: "Gearbox Repair", slug: "gearbox-repair", icon: "Settings2", description: "Manual and automatic gearbox repair and rebuilds.", commissionPct: 10 },
  { name: "Brake Repairs", slug: "brake-repairs", icon: "Disc3", description: "Pads, discs, calipers, brake lines and ABS faults.", commissionPct: 8 },
  { name: "Suspension Repairs", slug: "suspension-repairs", icon: "Waves", description: "Shocks, springs, bushes, control arms and alignment-related work.", commissionPct: 8 },
  { name: "Electrical Repairs", slug: "electrical-repairs", icon: "Zap", description: "Alternators, starters, wiring faults and electrical diagnostics.", commissionPct: 8 },
  { name: "Computer Diagnostics", slug: "computer-diagnostics", icon: "Activity", description: "OBD scanning, fault finding and ECU diagnostics.", commissionPct: 6 },
  { name: "Vehicle Servicing", slug: "vehicle-servicing", icon: "ClipboardCheck", description: "Full services, filters, fluids and inspection schedules.", commissionPct: 6 },
  { name: "Oil Changes", slug: "oil-changes", icon: "Droplets", description: "Engine oil and filter changes with checks.", commissionPct: 5 },
  { name: "Air-Conditioning Repairs", slug: "aircon-repairs", icon: "Snowflake", description: "AC regas, compressors, condensers and leak repairs.", commissionPct: 8 },
  { name: "Clutch Replacement", slug: "clutch-replacement", icon: "CircleDot", description: "Clutch kits, master/slave cylinders and flywheel work.", commissionPct: 10 },
  { name: "Tyre Replacement", slug: "tyre-replacement", icon: "Circle", description: "Tyre fitting, balancing, puncture repairs and rotation.", commissionPct: 5 },
  { name: "Wheel Alignment", slug: "wheel-alignment", icon: "Ruler", description: "2-wheel and 4-wheel computerised alignment.", commissionPct: 5 },
  { name: "Panel Beating", slug: "panel-beating", icon: "Hammer", description: "Body straightening, dent removal and accident repair.", commissionPct: 10 },
  { name: "Spray Painting", slug: "spray-painting", icon: "Paintbrush", description: "Resprays, scratch repair and colour matching.", commissionPct: 10 },
  { name: "Towing", slug: "towing", icon: "Truck", description: "Breakdown towing and recovery within and between towns.", commissionPct: 12 },
  { name: "Battery Replacement", slug: "battery-replacement", icon: "BatteryCharging", description: "Battery testing, supply and fitting.", commissionPct: 5 },
  { name: "Pre-purchase Inspection", slug: "pre-purchase-inspection", icon: "SearchCheck", description: "Independent inspection before you buy a used vehicle.", commissionPct: 6 },
  { name: "Roadside Assistance", slug: "roadside-assistance", icon: "LifeBuoy", description: "On-the-spot help: jumpstarts, fuel, tyres and minor repairs.", commissionPct: 12 },
];

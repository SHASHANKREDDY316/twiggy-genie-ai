export const DIET_TYPES = ["veg", "nonveg", "jain", "eggetarian"] as const;
export type DietType = (typeof DIET_TYPES)[number];

export const DIET_LABELS: Record<DietType, string> = {
  veg: "Vegetarian",
  nonveg: "Non-Vegetarian",
  jain: "Jain (No Onion/Garlic/Root Veg)",
  eggetarian: "Eggetarian",
};

export const SPICE_LEVELS = [
  "mild",
  "medium",
  "spicy",
  "extra_spicy",
  "unknown",
] as const;
export type SpiceLevel = (typeof SPICE_LEVELS)[number];

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ACTIVE_ORDER_PROGRESSION: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
];

export const HIGH_VALUE_THRESHOLD_PAISE = 200_000; // ₹2,000.00
export const DEFAULT_CONFIRMATION_TTL_SECONDS = 300; // 5 minutes

export const CITY_DEFAULT_COORDS: Record<
  string,
  { latitude: number; longitude: number; defaultAddress: string }
> = {
  bengaluru: {
    latitude: 12.9784,
    longitude: 77.6408,
    defaultAddress: "100 Feet Road, Indiranagar, Bengaluru",
  },
  bangalore: {
    latitude: 12.9784,
    longitude: 77.6408,
    defaultAddress: "100 Feet Road, Indiranagar, Bengaluru",
  },
  mumbai: {
    latitude: 19.0596,
    longitude: 72.8295,
    defaultAddress: "Pali Hill, Bandra West, Mumbai",
  },
  delhi: {
    latitude: 28.6315,
    longitude: 77.2167,
    defaultAddress: "Connaught Place, New Delhi",
  },
  "new delhi": {
    latitude: 28.6315,
    longitude: 77.2167,
    defaultAddress: "Connaught Place, New Delhi",
  },
  hyderabad: {
    latitude: 17.4326,
    longitude: 78.4071,
    defaultAddress: "Jubilee Hills, Hyderabad",
  },
  chennai: {
    latitude: 13.0418,
    longitude: 80.2341,
    defaultAddress: "T. Nagar, Chennai",
  },
  pune: {
    latitude: 18.5362,
    longitude: 73.894,
    defaultAddress: "Koregaon Park, Pune",
  },
  kolkata: {
    latitude: 22.5535,
    longitude: 88.3527,
    defaultAddress: "Park Street, Kolkata",
  },
};

export const ALLERGEN_ALIASES: Record<string, string[]> = {
  peanut: ["peanut", "peanuts", "groundnut", "groundnuts", "arachis", "moongphali", "singdana"],
  tree_nut: [
    "tree nut",
    "tree nuts",
    "cashew",
    "cashews",
    "kaju",
    "almond",
    "almonds",
    "badam",
    "walnut",
    "walnuts",
    "pistachio",
    "pistachios",
    "pista",
    "hazelnut",
    "pecan",
    "nut",
    "nuts",
  ],
  dairy: [
    "dairy",
    "milk",
    "paneer",
    "ghee",
    "butter",
    "cream",
    "cheese",
    "curd",
    "yogurt",
    "yoghurt",
    "dahi",
    "khoya",
    "mawa",
    "malai",
    "whey",
    "casein",
    "lactose",
  ],
  gluten: ["gluten", "wheat", "maida", "atta", "barley", "rye", "semolina", "sooji", "rava", "naan", "roti", "bread"],
  soy: ["soy", "soya", "soybean", "soybeans", "tofu", "edamame", "tamari", "soy sauce"],
  egg: ["egg", "eggs", "anda", "mayonnaise", "mayo"],
  shellfish: ["shellfish", "shrimp", "prawn", "prawns", "crab", "lobster", "mussel", "oyster", "jhinga"],
  fish: ["fish", "salmon", "tuna", "pomfret", "surmai", "rohu", "hilsa", "anchovy"],
  sesame: ["sesame", "til", "tahini", "gingelly"],
  mustard: ["mustard", "rai", "sarson", "kasundi"],
  celery: ["celery"],
  sulfites: ["sulfite", "sulfites", "sulphite", "sulphites"],
};

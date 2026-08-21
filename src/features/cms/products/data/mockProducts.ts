import { CmsProduct, ProductCategory } from "../types/product.types";

export const productCategories: ProductCategory[] = [
  "Smart Bins",
  "Waste Analytics",
  "Collections",
  "Sensors",
];

export const seededProductImages = [
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0%' y1='0%' x2='100%' y2='100%'><stop offset='0%' stop-color='%230f172a'/><stop offset='100%' stop-color='%2306b6d4'/></linearGradient></defs><rect width='800' height='600' rx='40' fill='url(%23g)'/><circle cx='640' cy='140' r='92' fill='%23ffffff' fill-opacity='0.12'/><rect x='120' y='160' width='260' height='260' rx='28' fill='%23ffffff' fill-opacity='0.16'/><path d='M170 220h160v160H170z' fill='none' stroke='%23ffffff' stroke-width='18'/><path d='M210 260h80' stroke='%23ffffff' stroke-width='18' stroke-linecap='round'/><text x='120' y='500' fill='%23ffffff' font-family='Arial, sans-serif' font-size='48' font-weight='700'>SmartBin Pro</text></svg>",
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><rect width='800' height='600' rx='40' fill='%23111827'/><rect x='90' y='90' width='620' height='420' rx='32' fill='%231d4ed8' fill-opacity='0.22'/><path d='M140 410C220 320 280 340 350 280s120-90 220-40 120 20 160-30' fill='none' stroke='%23f8fafc' stroke-width='18' stroke-linecap='round'/><circle cx='210' cy='210' r='26' fill='%2306b6d4'/><circle cx='580' cy='180' r='34' fill='%23f59e0b'/><text x='120' y='500' fill='%23e2e8f0' font-family='Arial, sans-serif' font-size='48' font-weight='700'>Analytics Suite</text></svg>",
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0%' y1='100%' x2='100%' y2='0%'><stop offset='0%' stop-color='%230f766e'/><stop offset='100%' stop-color='%23059669'/></linearGradient></defs><rect width='800' height='600' rx='40' fill='url(%23g)'/><rect x='170' y='120' width='460' height='320' rx='50' fill='%23ffffff' fill-opacity='0.14'/><path d='M260 300h280' stroke='%23ffffff' stroke-width='20' stroke-linecap='round'/><path d='M400 200v200' stroke='%23ffffff' stroke-width='20' stroke-linecap='round'/><text x='120' y='500' fill='%23ffffff' font-family='Arial, sans-serif' font-size='48' font-weight='700'>Sense Node</text></svg>",
];

export const mockProducts: CmsProduct[] = [
  {
    id: "smartbin-pro",

    name: "SmartBin Pro",

    category: "Smart Bins",

    tagline: "Smart waste monitoring for modern cities",

    description:
      "An intelligent sensor-enabled Smart Bin designed to monitor waste levels and improve collection efficiency.",

    price: "$4,200",

    badge: "Most Popular",

    releaseDate: "2026-05-18",

    images: [seededProductImages[0]],

    benefits: [
      "Reduce overflow incidents",
      "Improve collection efficiency",
      "Support remote monitoring",
    ],

    features: [
      "Fill-level monitoring",
      "Solar-powered operation",
      "Remote diagnostics",
      "Status monitoring",
    ],

    specifications: [
      {
        id: "spec-1",
        label: "Connectivity",
        value: "4G / LoRaWAN / NB-IoT",
      },
      {
        id: "spec-2",
        label: "Power",
        value: "Solar + battery backup",
      },
      {
        id: "spec-3",
        label: "Material",
        value: "Reinforced polymer shell",
      },
    ],

    applications: [
      "Smart city waste collection",
      "University campuses",
      "Public parks",
    ],

    status: "published",

    updatedAt: "2026-08-12",
  },

  {
    id: "smart-route-suite",

    name: "Smart Route Suite",

    category: "Waste Analytics",

    tagline: "Data-driven waste collection planning",

    description:
      "A waste analytics platform designed to support better collection and operational planning.",

    price: "$2,800",

    badge: "New",

    releaseDate: "2026-06-04",

    images: [seededProductImages[1]],

    benefits: [
      "Improve route planning",
      "Reduce unnecessary collections",
      "Improve operational visibility",
    ],

    features: [
      "Route analysis",
      "Performance dashboard",
      "Collection insights",
    ],

    specifications: [
      {
        id: "spec-1",
        label: "Platform",
        value: "Web dashboard",
      },
    ],

    applications: [
      "Municipal collection planning",
      "Waste management companies",
    ],

    status: "draft",

    updatedAt: "2026-08-11",
  },

  {
    id: "sense-node",

    name: "Sense Node",

    category: "Sensors",

    tagline: "Compact monitoring sensor for Smart Bin systems",

    description: "A low-power sensor designed to monitor Smart Bin conditions.",

    price: "$980",

    badge: "Flexible",

    releaseDate: "2026-03-14",

    images: [seededProductImages[2]],

    benefits: ["Easy deployment", "Low power consumption", "Remote monitoring"],

    features: ["Low power", "Weather resistant", "Secure communication"],

    specifications: [
      {
        id: "spec-1",
        label: "Connectivity",
        value: "LoRaWAN / NB-IoT",
      },
      {
        id: "spec-2",
        label: "Protection",
        value: "IP67",
      },
    ],

    applications: ["Smart Bin sensor networks", "Environmental monitoring"],

    status: "published",

    updatedAt: "2026-08-10",
  },
];

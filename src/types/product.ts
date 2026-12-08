export interface MaterialFinish {
  id: string;
  name: string;
  hex: string;
  description: string;
}

export interface ProductDimensions {
  height: string;
  diameter?: string;
  width?: string;
  depth?: string;
  weight: string;
}

export interface ProductSpecs {
  layerResolution: string;
  material: string;
  bulbSocket?: string;
  tuning?: string;
  pickups?: string;
  irrigation?: string;
  cableType?: string;
  productionTime: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  categoryShort?: string;
  price: number;
  currency: string;
  installmentsText: string;
  image: string;
  galleryImages: string[];
  dimensions: ProductDimensions;
  specs: ProductSpecs;
  finishes: MaterialFinish[];
  stockStatus: "in_stock" | "made_to_order";
  stockText: string;
  featured: boolean;
  isHero?: boolean;
  isPaused?: boolean;
  rating: number;
  reviewsCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export const PRESET_CATEGORIES = [
  {
    value: "Lámparas (Línea Lumina)",
    short: "Lámpara Lumina",
  },
  {
    value: "Instrumentos (Línea Luthier 3D)",
    short: "Luthier 3D",
  },
  {
    value: "DecoVerde 3D (Natura, Kokedamas y 3D)",
    short: "DecoVerde 3D",
  },
  {
    value: "Decoración y Esculturas 3D",
    short: "Deco 3D",
  },
  {
    value: "Organizadores y Escritorio 3D",
    short: "Escritorio 3D",
  },
  {
    value: "Accesorios Tech y Soportes 3D",
    short: "Tech 3D",
  },
  {
    value: "Arte y Coleccionables 3D",
    short: "Coleccionables 3D",
  },
  {
    value: "Hogar y Cocina 3D",
    short: "Hogar 3D",
  },
  {
    value: "Prototipos y Pedidos a Medida",
    short: "A Medida 3D",
  },
] as const;

export interface StorageFile {
  name: string;
  url: string;
  size: number;
  mimeType?: string;
  updatedAt?: string;
}

export interface StorageListResponse {
  configured: boolean;
  bucket: string;
  files: StorageFile[];
}

export function createEmptyProduct(): Product {
  return {
    id: "",
    slug: "",
    name: "",
    tagline: "",
    description: "",
    category: "Lámparas (Línea Lumina)",
    categoryShort: "Lámpara Lumina",
    price: 0,
    currency: "ARS",
    installmentsText: "3 cuotas sin interés o 10% OFF por transferencia",
    image: "",
    galleryImages: [],
    dimensions: {
      height: "",
      diameter: "",
      width: "",
      depth: "",
      weight: "",
    },
    specs: {
      layerResolution: "0.20mm micro-capas de alta definición",
      material: "Bio-PLA sustentable de origen vegetal",
      bulbSocket: "",
      tuning: "",
      pickups: "",
      irrigation: "",
      cableType: "",
      productionTime: "",
    },
    finishes: [
      {
        id: "blanco-marfil",
        name: "Blanco Marfil Traslúcido",
        hex: "#F6F3EE",
        description: "Acabado original de difusión cálida",
      },
    ],
    stockStatus: "in_stock",
    stockText: "En Stock (Entrega Inmediata)",
    featured: false,
    isHero: false,
    isPaused: false,
    rating: 5.0,
    reviewsCount: 0,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

import { businessInfo } from "./businessInfo.js";

export const baseStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: businessInfo.brand,
      alternateName: "cuarentamas",
      url: businessInfo.website,
      email: businessInfo.email,
      sameAs: [
        "https://www.instagram.com/cuarentamas_official/",
        "https://www.facebook.com/cuarentamascom/",
      ],
    },
    {
      "@type": "WebSite",
      name: businessInfo.brand,
      url: businessInfo.website,
      inLanguage: "es-CO",
    },
  ],
};

export const productStructuredData = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Colágeno Hidrolizado 40+",
  description:
    "Péptidos de colágeno bovino hidrolizado tipo I y III, de sabor neutro, en presentación de 200 g.",
  image: `${businessInfo.website}/email/logo-40plus.jpg`,
  brand: { "@type": "Brand", name: businessInfo.brand },
  manufacturer: { "@type": "Organization", name: businessInfo.manufacturer },
  sku: "COLAGENO-40-200G",
  offers: {
    "@type": "Offer",
    url: `${businessInfo.website}/producto/colageno-hidrolizado-40`,
    priceCurrency: "COP",
    price: "69900",
    availability: "https://schema.org/InStock",
    seller: { "@type": "Organization", name: businessInfo.legalName },
  },
};

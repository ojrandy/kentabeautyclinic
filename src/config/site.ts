export const siteConfig = {
  name: "Kenta Beauty Clinic",
  shortName: "KT Beauty Clinic",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  social: {
    facebook: "https://web.facebook.com/Kentabeautyclinic/",
    instagram: "https://www.instagram.com/kentabeautyclinic/",
    tiktok: "https://www.tiktok.com/@kentabeautyclinic",
  },
} as const;

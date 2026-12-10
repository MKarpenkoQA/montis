import type { SiteContent, SiteMedia } from "./types";
import siteJson from "../../content/site.json";

export const defaultSiteMedia: SiteMedia = {
  heroVideo: "/media/montis-hero.mp4",
  heroVideoMobile: "/media/montis-hero-mobile.mp4",
  heroPoster: "/media/mountain-lake-hero.jpg",
  heroDesktopImage: "/media/montis-hero-desktop.jpg",
  heroDesktopTone: "light",
  logo: "/media/logo-montis.png",
  logoIcon: "/media/logo-montis-icon.png",
  sourceVideo: "/media/montis-bottle.mp4",
  sourcePoster: "/media/montis-bottle-poster.jpg",
  sourceMobileImage: "/media/black.png",
  purificationSteps: [
    "/media/filtration.png",
    "/media/uv.png",
    "/media/ozone.png",
    "/media/osmos.png",
  ],
  ctaBackground: "/media/back.png",
  lifestyleMain: "/media/photos/montis-ice.jpg",
  lifestyleSide: "/media/photos/montis-lifestyle.jpg",
};

const bundled = siteJson as unknown as SiteContent;

export const defaultSiteContent: SiteContent = {
  ...bundled,
  catalog: bundled.catalog ?? [],
  faq: bundled.faq ?? [],
  stores: bundled.stores ?? [],
  documents: bundled.documents ?? [],
  media: { ...defaultSiteMedia, ...bundled.media },
};

export type { Language, TranslationBundle, SiteSettings, SiteMedia, SiteContent } from "./types";

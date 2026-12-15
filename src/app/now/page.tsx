import type { Metadata } from "next";
import BackgroundLayout from "@/components/BackgroundLayout";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import PortalRadio from "@/components/now/PortalRadio";
import portalStyles from "@/components/now/PortalRadio.module.css";
import NowExperience, { type NextRace } from "@/components/now/NowExperience";
import NowRaceCard from "@/components/now/NowRaceCard";
import { Suspense } from "react";
import { getSocialPreview } from "@/lib/social-preview";

export async function generateMetadata(): Promise<Metadata> {
  const { card, images } = await getSocialPreview();
  return {
    title: "Now | byPixelTV",
    description:
      "A quick snapshot of what byPixelTV is currently listening to, playing, watching, using, and coding with.",
    openGraph: {
      title: "Now | byPixelTV",
      description: "Music, games, tech, F1 and the languages currently shaping my day-to-day.",
      images,
      type: "website",
    },
    twitter: {
      card,
      title: "Now | byPixelTV",
      description: "Music, games, tech, F1 and the languages currently shaping my day-to-day.",
      images,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

interface F1CalendarRace {
  name: string;
  location: string;
  round: number;
  slug: string;
  sessions: Record<string, string>;
}

const fallbackRace = null;

const trackImages: Record<string, string> = {
  "austrian-grand-prix": "/assets/f1/spielberg-3.svg",
  "british-grand-prix": "/assets/f1/silverstone-8.svg",
  "belgian-grand-prix": "/assets/f1/spa-francorchamps-4.svg",
  "hungarian-grand-prix": "/assets/f1/hungaroring-3.svg",
  "dutch-grand-prix": "/assets/f1/zandvoort-5.svg",
  "italian-grand-prix": "/assets/f1/monza-7.svg",
  "spanish-grand-prix": "/assets/f1/madring-1.svg",
  "azerbaijan-grand-prix": "/assets/f1/baku-1.svg",
  "singapore-grand-prix": "/assets/f1/marina-bay-4.svg",
  "us-grand-prix": "/assets/f1/austin-1.svg",
  "mexican-grand-prix": "/assets/f1/mexico-city-3.svg",
  "brazilian-grand-prix": "/assets/f1/interlagos-2.svg",
  "las-vegas-grand-prix": "/assets/f1/las-vegas-1.svg",
  "qatar-grand-prix": "/assets/f1/lusail-1.svg",
  "abu-dhabi-grand-prix": "/assets/f1/yas-marina-2.svg",
};

export const revalidate = 21600;

async function getNextRace(): Promise<NextRace | null> {
  try {
    const res = await fetch("https://f1calendar.com/api/calendar", {
      next: { revalidate },
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      return fallbackRace;
    }

    const data = (await res.json()) as { races?: F1CalendarRace[] };
    const now = Date.now();
    const next = data.races
      ?.map((race) => ({
        ...race,
        date: race.sessions["Grand Prix"],
      }))
      .filter((race) => race.date && new Date(race.date).getTime() > now)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0];

    if (!next) {
      return fallbackRace;
    }

    return {
      name: next.name,
      location: next.location,
      round: next.round,
      date: next.date,
      trackImage: trackImages[next.slug],
    };
  } catch {
    return fallbackRace;
  }
}

async function NextRaceCard() {
  return <NowRaceCard race={await getNextRace()} />;
}

export default function NowPage() {
  return (
    <BackgroundLayout>
      <Navbar />
      <NowExperience
        raceCard={
          <Suspense fallback={<NowRaceCard loading />}>
            <NextRaceCard />
          </Suspense>
        }
      />
      <div className={portalStyles.ending}>
        <SiteFooter />
        <PortalRadio />
      </div>
    </BackgroundLayout>
  );
}

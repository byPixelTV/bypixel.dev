import BackgroundLayout from "@/components/BackgroundLayout";
import Navbar from "@/components/Navbar";
import Profile from "@/components/Profile";
import HorizontalGallery from "@/components/projects/ProjectsGalery";
import CodingJourney from "@/components/projects/CodingJourney";
import SiteFooter from "@/components/SiteFooter";
import { Metadata } from "next";
import { Suspense } from "react";
import Reveal from "@/components/portfolio/Reveal";
import { HomeSpotifyWarning } from "@/components/admin/spotify-warning";
import { getSocialPreview } from "@/lib/social-preview";

export async function generateMetadata(): Promise<Metadata> {
  const { card, images } = await getSocialPreview();
  return {
    title: "Home | byPixelTV - Software Developer",
    description: "My personal website used as a portfolio and blog.",
    keywords: [
      "bypixeltv",
      "bypixel",
      "software developer",
      "web developer",
      "blog",
      "programming",
      "coding",
      "tutorials",
      "technology",
      "development",
      "nextjs",
      "bypixel.dev",
    ],
    authors: [{ name: "byPixelTV" }],
    openGraph: {
      siteName: "byPixelTV — Software Developer",
      images,
      title: "Home",
      description:
        "Welcome to my personal website, a portfolio and blog showcasing my work as a software developer. Explore my projects, tutorials, and insights into the world of programming. Join me on this journey of coding and creativity!",
      type: "website",
    },
    twitter: {
      card,
      title: "Home | byPixelTV - Software Developer",
      description: "My personal website used as a portfolio and blog.",
      images,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function About() {
  return (
    <BackgroundLayout>
      <Navbar />
      <main className="relative z-10 w-full pb-14 pt-22 md:pt-26">
        <Suspense fallback={null}>
          <HomeSpotifyWarning />
        </Suspense>
        <Reveal className="home-experience mx-auto w-full max-w-395 space-y-10 px-4 sm:px-7 md:space-y-20 lg:px-12">
          <section id="top" className="py-2 scroll-mt-28">
            <Profile />
          </section>
          <section id="projects" className="space-y-10 scroll-mt-28 md:space-y-20">
            <HorizontalGallery />
            <div id="journey" className="scroll-mt-28">
              <CodingJourney />
            </div>
          </section>
        </Reveal>
      </main>
      <SiteFooter />
    </BackgroundLayout>
  );
}

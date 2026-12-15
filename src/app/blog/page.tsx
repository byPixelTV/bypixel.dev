import type { Metadata } from "next";
import { Suspense } from "react";
import BlogFeed from "@/components/blog/BlogFeed";
import BlogFeedSkeleton from "@/components/blog/BlogFeedSkeleton";
import { getSocialPreview } from "@/lib/social-preview";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { card, images } = await getSocialPreview();
  return {
    title: "Blog | byPixelTV",
    description: "Notes on development, projects and whatever I’m learning.",
    openGraph: { type: "website", images },
    twitter: { card, images },
  };
}

export default function BlogPage() {
  return (
    <main className="simple-blog">
      <header className="simple-page-header">
        <p className="simple-label">B Y P I X E L / W R I T I N G</p>
        <h1>
          Blog<span>.</span>
        </h1>
        <p>Notes on development, projects and whatever I’m learning.</p>
      </header>
      <Suspense fallback={<BlogFeedSkeleton />}>
        <BlogFeed />
      </Suspense>
    </main>
  );
}

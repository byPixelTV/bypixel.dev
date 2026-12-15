import ArticleLoading from "./loading";
import { getReadablePost } from "@/lib/blog-post-data";
import { getSocialPreview } from "@/lib/social-preview";
import { Metadata } from "next";
import { Suspense } from "react";
import { BlogPostContent } from "./content";
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  const defaultTitle = "byPixelTV - Software Developer";
  const defaultDescription =
    "Software Developer with passion for code. Check out my projects and socials.";
  const siteUrl = "https://bypixel.dev";

  try {
    const response = await getReadablePost(slug);

    const post = response.post;

    if (response.error || !post) {
      const { card, images } = await getSocialPreview();
      return {
        title: "Post Not Found | byPixelTV",
        description: "The requested blog post could not be found.",
        openGraph: {
          title: "Post Not Found | byPixelTV",
          description: "The requested blog post could not be found.",
          url: `${siteUrl}/blog/post/${slug}`,
          images,
        },
        twitter: {
          card,
          title: "Post Not Found | byPixelTV",
          description: "The requested blog post could not be found.",
          images,
        },
      };
    }

    const title = post.title || defaultTitle;
    const description = post.shortDescription || defaultDescription;
    const { card, images } = await getSocialPreview(post.thumbnail, title);
    const postUrl = `${siteUrl}/blog/post/${slug}`;

    return {
      title: `${title} | byPixelTV`,
      description,
      keywords: [
        "bypixeltv",
        "bypixel",
        "software developer",
        "web developer",
        "blog",
        "programming",
        "coding",
        post.title,
      ].filter(Boolean),
      authors: [{ name: "byPixelTV" }],
      openGraph: {
        url: postUrl,
        title,
        description,
        images,
        siteName: "byPixelTV — Software Developer",
        publishedTime: post.creationDate,
        modifiedTime: post.updateDate,
      },
      twitter: { card, title, description, images },
      robots: {
        index: !post.draft,
        follow: true,
      },
    };
  } catch {
    const { card, images } = await getSocialPreview();
    return {
      title: `Blog Post | byPixelTV`,
      description: defaultDescription,
      openGraph: {
        title: `Blog Post | byPixelTV`,
        description: defaultDescription,
        url: `${siteUrl}/blog/post/${slug}`,
        images,
      },
      twitter: { card, images },
    };
  }
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;

  return (
    <>
      <Suspense fallback={<ArticleLoading />}>
        <BlogPostContent slug={slug} />
      </Suspense>
    </>
  );
}

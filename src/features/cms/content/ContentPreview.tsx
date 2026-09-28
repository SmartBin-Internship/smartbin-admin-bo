import Image from "next/image";
import type { CmsContent } from "./types/content.type";
import { resolveMediaReference } from "../media/data/mediaStore";
import HomePagePreview from "./preview/HomePagePreview";
import AboutPagePreview from "./preview/AboutPagePreview";
import ContactPagePreview from "./preview/ContactPagePreview";

interface ContentPreviewProps {
  content: CmsContent;
}

export default function ContentPreview({ content }: ContentPreviewProps) {
  // Legacy content can have `image: ""` with a still-valid `imageUrl` (or
  // vice versa) — fall back between the two rather than only reading
  // `imageUrl`, otherwise the preview blanks out an image that's still set.
  const imageSource = content.image || content.imageUrl || "";
  const imageUrl = imageSource
    ? (resolveMediaReference(imageSource) ?? imageSource)
    : "";
  const heading = content.heading || content.title || "Your title here";
  const body = content.body || "Your content description will appear here.";

  // The Home, About and Contact pages render every section as a live,
  // full-page preview of the public site.
  if (content.page === "home") {
    return <HomePagePreview content={content} />;
  }

  if (content.page === "about") {
    return <AboutPagePreview content={content} />;
  }

  if (content.page === "contact") {
    return <ContactPagePreview content={content} />;
  }

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
        Preview
      </p>

      <div className="mt-4 space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950/40">
        <div className="flex flex-wrap gap-3 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <span>{content.page}</span>
          <span>{content.type}</span>
          <span>{content.section}</span>
          <span>{content.status}</span>
        </div>

        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
          {heading}
        </h2>
        <p className="whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">
          {body}
        </p>

        {imageUrl && (
          <div className="relative mt-3 aspect-video overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-950">
            <Image
              src={imageUrl}
              alt={heading}
              fill
              unoptimized
              className="object-cover"
            />
          </div>
        )}
      </div>
    </div>
  );
}

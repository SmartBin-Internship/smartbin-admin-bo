import Image from "next/image";
import type { CmsContent } from "./types/content.type";
import { resolveMediaReference } from "../media/data/mediaStore";
import HomePagePreview from "./preview/HomePagePreview";
import ContactPagePreview from "./preview/ContactPagePreview";

interface ContentPreviewProps {
  content: CmsContent;
}

const aboutFeatures = ["Premium Quality", "24/7 Support", "Easy Integration"];

export default function ContentPreview({ content }: ContentPreviewProps) {
  // Legacy content can have `image: ""` with a still-valid `imageUrl` (or
  // vice versa) — fall back between the two rather than only reading
  // `imageUrl`, otherwise the preview blanks out an image that's still set.
  const imageSource = content.image || content.imageUrl || "";
  const imageUrl = imageSource
    ? (resolveMediaReference(imageSource) ?? imageSource)
    : "";
  const isHome = content.page === "home";
  const isAbout = content.page === "about";
  const isContact = content.page === "contact";
  const heading = content.heading || content.title || "Your title here";
  const body = content.body || "Your content description will appear here.";

  // The Home and Contact pages render every section as a live, full-page
  // preview of the public site.
  if (isHome) {
    return <HomePagePreview content={content} />;
  }

  if (isContact) {
    return <ContactPagePreview content={content} />;
  }

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
        Preview
      </p>

      {isAbout && (
        <div className="mt-4 overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-[0_25px_80px_-35px_rgba(2,132,199,0.35)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-900/20">
          <section className="relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-cyan-50 p-6 text-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 dark:text-slate-100 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.25),_transparent_38%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.22),_transparent_30%)]" />
            <div className="relative grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/70 px-3 py-1 text-sm font-semibold text-slate-800 backdrop-blur dark:border-white/15 dark:bg-white/10 dark:text-slate-100">
                  Smart city innovation
                </div>
                <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                  {heading}
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {body}
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-full bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
                  >
                    Explore our solutions
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center rounded-full border border-slate-300 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-white/90 dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                  >
                    Talk to the team
                  </button>
                </div>
                <div className="mt-6 grid gap-2 sm:grid-cols-3">
                  {[
                    { value: "24/7", label: "monitoring" },
                    { value: "98%", label: "visibility" },
                    { value: "4.9/5", label: "experience" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-slate-200 bg-white/70 p-4 backdrop-blur dark:border-white/10 dark:bg-white/10"
                    >
                      <p className="text-lg font-semibold text-slate-900 dark:text-white">
                        {item.value}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative">
                <div className="absolute inset-0 rounded-[2rem] bg-cyan-400/20 blur-3xl" />
                <div className="relative overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/90 p-3 shadow-2xl shadow-slate-950/20 backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900/80">
                  {imageUrl ? (
                    <div className="relative h-[420px] w-full overflow-hidden rounded-[1.25rem]">
                      <Image
                        src={imageUrl}
                        alt={heading}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-[420px] w-full items-center justify-center rounded-[1.25rem] bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
                      Image preview
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="px-6 py-10 sm:px-8 lg:px-10 lg:py-12">
            <div className="grid items-center gap-8 rounded-[2rem] border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-cyan-50 p-6 text-slate-900 shadow-lg shadow-slate-200/60 dark:border-slate-700 dark:from-slate-900 dark:via-slate-800 dark:to-slate-700 dark:text-slate-100 dark:shadow-slate-950/40 lg:grid-cols-[0.95fr_1.05fr]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-blue-600 dark:text-blue-400">
                  What is Smart Bin?
                </p>
                <h2 className="mt-2 text-lg font-bold tracking-tight text-slate-950 sm:text-xl dark:text-slate-100">
                  Designed to make waste operations visible, efficient, and
                  easier to manage
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {body}
                </p>
                <div className="mt-4 space-y-3 pt-2">
                  {aboutFeatures.map((feature) => (
                    <div key={feature} className="flex items-start gap-3">
                      <div className="mt-1.5 h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                      <span className="text-sm text-slate-700 dark:text-slate-300">
                        {feature}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative overflow-hidden rounded-[1.75rem] border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-cyan-50 p-3 dark:border-slate-700 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700">
                {imageUrl ? (
                  <div className="relative h-[320px] w-full overflow-hidden rounded-[1.25rem]">
                    <Image
                      src={imageUrl}
                      alt={heading}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-[320px] w-full items-center justify-center rounded-[1.25rem] bg-slate-100 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    Image preview
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {!isHome && !isAbout && (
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
      )}
    </div>
  );
}

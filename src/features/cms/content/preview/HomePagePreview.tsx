"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, HelpCircle, Sparkles } from "lucide-react";

import type { CmsContent } from "../types/content.type";
import { getContentItems } from "../data/contentStore";
import { resolveMediaReference } from "../../media/data/mediaStore";
import { parseCards, parseGallery } from "../schema/pageContentSchema";
import { getCardIcon } from "../schema/iconLibrary";
import { fetchPlatformStats } from "@/services/report.service";
import { listProductsApi } from "@/services/cms.service";
import type { CmsProduct } from "../../products/types/product.types";
import { getPublishedFaqItems } from "../../faqs/data/faqStore";
import type { CmsFaq } from "../../faqs/types/faq.types";
import {
  HOME_FAQ_DEFAULTS,
  HOME_FAQ_QUESTIONS,
  HOME_FEATURE_DEFAULTS,
  HOME_FEATURES,
  HOME_HERO_DEFAULTS,
  HOME_HERO_STAT_FALLBACKS,
  HOME_NEW_ARRIVAL_DEFAULTS,
  HOME_NEW_ARRIVALS,
  HOME_OVERVIEW_DEFAULTS,
  HOME_OVERVIEW_HIGHLIGHTS,
} from "./homePreviewData";

type Fields = Record<string, string>;

interface HomePagePreviewProps {
  /** Single-section editor: the section currently being edited. */
  content?: CmsContent;
  /**
   * Whole-page editor: live field values for every section, keyed by section
   * key. When provided, this fully drives the preview.
   */
  sections?: Record<string, Fields>;
}

/** Return a trimmed field value, or the fallback when it is blank. */
function value(fields: Fields, key: string, fallback: string): string {
  const raw = fields[key];
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Renders the full public Home page (every section) using the same layout as
 * `smartbin-fe`. The section currently open in the editor is merged live on top
 * of any saved content so the admin sees exactly what visitors will get.
 */
export default function HomePagePreview({
  content,
  sections,
}: HomePagePreviewProps) {
  const [siblings, setSiblings] = useState<CmsContent[]>([]);
  const needsSiblings = !sections;

  useEffect(() => {
    if (!needsSiblings) return;

    let cancelled = false;
    const load = window.setTimeout(() => {
      void getContentItems().then((items) => {
        if (cancelled) return;
        setSiblings(
          items.filter((item) => item.page === "home" && item.type === "page"),
        );
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(load);
    };
  }, [needsSiblings]);

  /** Field values for one Home section: saved content, then live edits on top. */
  const fieldsFor = (sectionKey: string): Fields => {
    if (sections) {
      return sections[sectionKey] ?? {};
    }
    const saved = siblings.find(
      (item) => item.sectionKey === sectionKey,
    )?.fields;
    const base: Fields = { ...(saved ?? {}) };
    if (content?.sectionKey === sectionKey) {
      return { ...base, ...(content.fields ?? {}) };
    }
    return base;
  };

  const hero = fieldsFor("hero");
  const overview = fieldsFor("overview");
  const newArrival = fieldsFor("newArrival");
  const feature = fieldsFor("feature");
  const faq = fieldsFor("faq");

  const overviewCards = overview.cards?.trim()
    ? parseCards(overview.cards)
    : HOME_OVERVIEW_HIGHLIGHTS;
  const featureCards = feature.cards?.trim()
    ? parseCards(feature.cards)
    : HOME_FEATURES;

  /*
   * The FAQ section's title/subtitle are edited here, and the questions show
   * either the FAQs the editor picked (`faq.faqs`) or, when that's empty, the
   * first published FAQs in order — same fallback the public Home page uses
   * via `/public/faqs`.
   */
  const [publishedFaqs, setPublishedFaqs] = useState<CmsFaq[]>([]);

  useEffect(() => {
    let cancelled = false;

    getPublishedFaqItems()
      .then((items) => {
        if (!cancelled) setPublishedFaqs(items);
      })
      .catch(() => {
        if (!cancelled) setPublishedFaqs([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedFaqIds = parseGallery(faq.faqs);
  const faqSelection =
    selectedFaqIds.length > 0
      ? selectedFaqIds
          .map((id) => publishedFaqs.find((item) => item.id === id))
          .filter((item): item is CmsFaq => Boolean(item))
      : publishedFaqs.slice(0, 3);

  /*
   * The New Arrival section's title/subtitle are edited here, but the cards
   * show either the products the editor picked (`newArrival.products`) or,
   * when that's empty, the newest published products — same fallback the
   * public Home page uses via `/public/products`.
   */
  const [publishedProducts, setPublishedProducts] = useState<CmsProduct[]>([]);

  useEffect(() => {
    let cancelled = false;

    listProductsApi()
      .then((items) => {
        if (cancelled) return;
        setPublishedProducts(
          items.filter((item) => item.status === "published"),
        );
      })
      .catch(() => {
        if (!cancelled) setPublishedProducts([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedProductIds = parseGallery(newArrival.products);
  const newArrivalProducts =
    selectedProductIds.length > 0
      ? selectedProductIds
          .map((id) => publishedProducts.find((product) => product.id === id))
          .filter((product): product is CmsProduct => Boolean(product))
      : [...publishedProducts]
          .sort((a, b) => {
            if (!a.releaseDate && !b.releaseDate) return 0;
            if (!a.releaseDate) return 1;
            if (!b.releaseDate) return -1;
            return b.releaseDate.localeCompare(a.releaseDate);
          })
          .slice(0, 3);

  const faqQuestions =
    faqSelection.length > 0 ? faqSelection : HOME_FAQ_QUESTIONS;

  const heroSlides = parseGallery(hero.slides)
    .map((ref) => resolveMediaReference(ref) ?? ref)
    .filter(Boolean);

  const [slide, setSlide] = useState(0);
  const activeSlide = heroSlides.length > 0 ? slide % heroSlides.length : 0;

  useEffect(() => {
    if (heroSlides.length < 2) return;
    const timer = window.setInterval(() => {
      setSlide((current) => (current + 1) % heroSlides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  /*
   * HERO HIGHLIGHT STATS
   *
   * These are real platform numbers, not CMS-edited copy — pulled from the
   * same analytics endpoint the Reports page uses. Fall back to placeholders
   * while loading or if the request fails (e.g. logged out, offline).
   */
  const [heroStats, setHeroStats] = useState(HOME_HERO_STAT_FALLBACKS);

  useEffect(() => {
    let cancelled = false;
    fetchPlatformStats()
      .then((stats) => {
        if (cancelled) return;
        const kg = stats.wasteAndOperations.totalWasteKg;
        setHeroStats([
          {
            value: stats.smartBins.total.toLocaleString(),
            label: HOME_HERO_STAT_FALLBACKS[0].label,
          },
          {
            value:
              kg >= 1000
                ? `${(kg / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} t`
                : `${Math.round(kg).toLocaleString()} kg`,
            label: HOME_HERO_STAT_FALLBACKS[1].label,
          },
          HOME_HERO_STAT_FALLBACKS[2],
        ]);
      })
      .catch(() => {
        if (!cancelled) setHeroStats(HOME_HERO_STAT_FALLBACKS);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          Preview
        </p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Home · public website
        </span>
      </div>

      {/* Browser-style frame */}
      <div className="mt-4 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            smartbin.example / home
          </span>
        </div>

        <div className="max-h-[70vh] overflow-y-auto">
          <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-8 sm:px-6">
            {/* ---------------------------------------------------------------- Hero / Banner */}
            <section className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-slate-900/60 shadow-sm">
              <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(96,165,250,0.35),rgba(56,189,248,0.28),rgba(219,234,254,0.54))]" />
              <div className="relative z-10 px-6 py-8 lg:px-8 lg:py-10">
                <div className="relative overflow-hidden rounded-[1.75rem] border border-white/15">
                  <div className="relative min-h-[24rem] overflow-hidden bg-slate-950">
                    {heroSlides.map((src, index) => (
                      <img
                        key={`${src}-${index}`}
                        src={src}
                        alt={`Home hero slide ${index + 1}`}
                        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
                          index === activeSlide ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    ))}
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-950/70 via-slate-950/30 to-slate-900/10" />

                    <div className="relative flex items-center pb-16 pt-8 sm:pb-20 sm:pt-10">
                      <div className="max-w-2xl px-8 py-4 sm:px-10 sm:py-6">
                        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-blue-200">
                          {value(hero, "eyebrow", HOME_HERO_DEFAULTS.eyebrow)}
                        </p>
                        <h1 className="mt-3 max-w-xl text-2xl font-black leading-[1.05] tracking-tight text-white sm:text-3xl">
                          {value(hero, "title", HOME_HERO_DEFAULTS.title)}
                        </h1>
                        <p className="mt-3 max-w-lg text-sm leading-6 text-slate-200">
                          {value(hero, "subtitle", HOME_HERO_DEFAULTS.subtitle)}
                        </p>
                        {/* Fixed buttons — not CMS-editable, always "Explore Solutions" / "View Live Map". */}
                        <div className="mt-6 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                          >
                            Explore Solutions <ArrowRight size={14} />
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/20"
                          >
                            View Live Map
                          </button>
                        </div>
                      </div>
                    </div>

                    {heroSlides.length > 1 && (
                      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
                        {heroSlides.map((_, index) => (
                          <button
                            key={index}
                            type="button"
                            aria-label={`Go to slide ${index + 1}`}
                            onClick={() => setSlide(index)}
                            className={`h-2 rounded-full transition-all ${
                              index === activeSlide
                                ? "w-6 bg-white"
                                : "w-2 bg-white/60 hover:bg-white/80"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid gap-2 md:grid-cols-3">
                  {heroStats.map((item, index) => (
                    <div
                      key={`${item.label}-${index}`}
                      className="rounded-2xl border border-white/15 bg-slate-950/30 p-3 text-white shadow-sm backdrop-blur-sm"
                    >
                      <p className="text-lg font-semibold text-white">
                        {item.value}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-200">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------- Overview */}
            <section className="rounded-[2rem] border border-slate-200/80 bg-white px-6 py-10 shadow-sm sm:px-8 dark:border-slate-700/80 dark:bg-slate-950 dark:shadow-none">
              {/*
               * Stacked, not the real site's `lg:grid-cols-[1.1fr_0.9fr]` split:
               * this mockup always renders inside a half-width editor column, so
               * a viewport-based `lg:` split still fires on large screens even
               * though the actual rendered width is far narrower — squeezing the
               * highlight cards until they look wrong. Stacking keeps the cards
               * a comfortable width regardless of the browser's real size.
               */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-blue-600 dark:text-blue-300">
                  {value(overview, "eyebrow", HOME_OVERVIEW_DEFAULTS.eyebrow)}
                </p>
                <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-slate-100">
                  {value(overview, "title", HOME_OVERVIEW_DEFAULTS.title)}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {value(overview, "body", HOME_OVERVIEW_DEFAULTS.body)}
                </p>
                <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white dark:bg-slate-700">
                  Learn more <ArrowRight size={14} />
                </span>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {overviewCards.map(({ icon, title, description }, index) => {
                  const Icon = getCardIcon(icon);
                  return (
                    <div
                      key={`${title}-${index}`}
                      className="rounded-2xl border border-slate-200/70 bg-white p-5 dark:border-slate-700/80 dark:bg-slate-900"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-300">
                        <Icon size={20} />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-slate-950 dark:text-slate-100">
                        {title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                        {description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ---------------------------------------------------------------- New Arrival */}
            <section className="rounded-[2rem] border border-slate-200/80 bg-white px-6 py-10 shadow-sm sm:px-8 dark:border-slate-700/80 dark:bg-slate-950 dark:shadow-none">
              <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full bg-blue-600/10 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-slate-800/70 dark:text-slate-100">
                    <Sparkles size={14} /> New arrivals
                  </div>
                  <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-slate-100">
                    {value(
                      newArrival,
                      "title",
                      HOME_NEW_ARRIVAL_DEFAULTS.title,
                    )}
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {value(newArrival, "body", HOME_NEW_ARRIVAL_DEFAULTS.body)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white dark:bg-slate-700">
                  View products <ArrowRight size={14} />
                </span>
              </div>

              {newArrivalProducts.length > 0 ? (
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  {newArrivalProducts.map((product) => (
                    <div
                      key={product.id}
                      className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white dark:border-slate-700/80 dark:bg-slate-900"
                    >
                      <div className="relative flex h-28 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 to-cyan-50 dark:from-slate-800 dark:to-slate-950">
                        {product.images[0] && (
                          <img
                            src={product.images[0]}
                            alt={product.name}
                            className="h-full w-full object-contain p-3"
                          />
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {product.name}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                          {product.tagline}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  {HOME_NEW_ARRIVALS.map(
                    ({ icon: Icon, title, description }) => (
                      <div
                        key={title}
                        className="rounded-2xl border border-slate-200/70 bg-white p-6 dark:border-slate-700/80 dark:bg-slate-900"
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-slate-800 dark:text-blue-300">
                          <Icon size={22} />
                        </div>
                        <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                          {description}
                        </p>
                      </div>
                    ),
                  )}
                </div>
              )}
            </section>

            {/* ---------------------------------------------------------------- Feature */}
            <section className="rounded-[2rem] border border-slate-200/80 bg-white py-12 shadow-sm dark:border-slate-700/80 dark:bg-slate-950 dark:shadow-none">
              <div className="mx-auto max-w-5xl px-6">
                <div className="sm:text-center">
                  <h2 className="text-xl font-bold tracking-tight text-sky-600 dark:text-sky-400">
                    Our Features
                  </h2>
                  <p className="mt-1.5 text-xl font-bold tracking-tight text-gray-900 sm:text-2xl dark:text-slate-100">
                    {value(feature, "title", HOME_FEATURE_DEFAULTS.title)}
                  </p>
                  <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-gray-600 dark:text-slate-400">
                    {value(feature, "body", HOME_FEATURE_DEFAULTS.body)}
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {featureCards.map(({ icon, title, description }, index) => {
                    const Icon = getCardIcon(icon);
                    return (
                      <div
                        key={`${title}-${index}`}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-900/20 dark:text-sky-300">
                          <Icon size={20} />
                        </div>
                        <h3 className="mt-3 text-sm font-semibold text-gray-900 dark:text-slate-100">
                          {title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-5 text-gray-600 dark:text-slate-400">
                          {description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------- FAQ */}
            <section className="rounded-[2rem] border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-cyan-50 px-6 py-10 shadow-sm sm:px-8 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2 text-blue-600 dark:text-cyan-300">
                    <HelpCircle size={16} aria-hidden="true" />
                    <p className="text-xs font-semibold uppercase tracking-[0.3em]">
                      Need to know?
                    </p>
                  </div>
                  <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                    {value(faq, "title", HOME_FAQ_DEFAULTS.title)}
                  </h2>
                  <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-sm dark:text-slate-300">
                    {value(faq, "subtitle", HOME_FAQ_DEFAULTS.subtitle)}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-blue-700 dark:text-cyan-300">
                  View all FAQs <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>

              <div className="mt-8 grid gap-3 lg:grid-cols-3">
                {faqQuestions.map((item) => (
                  <details
                    key={item.question}
                    className="group rounded-2xl border border-slate-200 bg-white/80 transition-colors open:border-blue-200 open:bg-blue-50/60 dark:border-slate-700 dark:bg-slate-950/60 dark:open:border-cyan-800 dark:open:bg-cyan-950/30"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-xs font-semibold text-slate-900 marker:hidden [&::-webkit-details-marker]:hidden dark:text-white">
                      {item.question}
                      <ChevronDown
                        size={16}
                        className="shrink-0 text-slate-400 transition-transform group-open:rotate-180 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="px-4 pb-4 text-xs leading-5 text-slate-600 dark:text-slate-300">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

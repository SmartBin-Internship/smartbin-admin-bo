import type { CmsFaq } from "../types/faq.types";

export const mockFaqs: CmsFaq[] = [
  {
    id: "faq-1",
    order: 1,
    question: "How do I register a SmartBin unit?",
    answer:
      "Go to the SmartBin admin portal, open Bins, and choose Register Bin. Fill in the gateway, owner, and location details before saving.",
    category: "SmartBin Usage",
    status: "published",
    updatedAt: "2026-08-21",
  },
  {
    id: "faq-2",
    order: 2,
    question: "What happens when a gateway goes offline?",
    answer:
      "The system marks connected bins as offline, stops live telemetry updates, and alerts the operations team so they can inspect the gateway.",
    category: "Troubleshooting",
    status: "draft",
    updatedAt: "2026-08-24",
  },
  {
    id: "faq-3",
    order: 3,
    question: "Can I change the order of FAQs?",
    answer:
      "Yes. Use the up and down controls in the FAQ table to reorder items. The public website can then show them in the same order.",
    category: "General",
    status: "unpublished",
    updatedAt: "2026-08-20",
  },
];

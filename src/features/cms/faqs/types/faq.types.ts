export type FaqStatus = "draft" | "published" | "unpublished";

export type FaqCategory =
  "General" | "SmartBin Usage" | "Collection" | "Billing" | "Troubleshooting";

export interface CmsFaq {
  id: string;
  order: number;
  question: string;
  answer: string;
  category: FaqCategory;
  status: FaqStatus;
  updatedAt: string;
}

export interface FaqFormValues {
  question: string;
  answer: string;
  category: FaqCategory | "";
  order: string;
}

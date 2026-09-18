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
  /**
   * Optimistic-concurrency token. Every FAQ write sends the version its screen
   * loaded the record at, and the backend rejects it with a 409 if the row has
   * moved on — see `updateFaqApi`.
   */
  version: number;
}

export interface FaqFormValues {
  question: string;
  answer: string;
  category: FaqCategory | "";
  order: string;
}

// src/types/index.ts
export * from "./auth.types";
export * from "./interview.types";
export * from "./candidate.types";
export * from "./feedback.types";
export * from "./analytics.types";

export * from "./applications.types";
export * from "./chats.types";
export {
  PaginatedResponse,
  ApiError,
  TableColumn,
  AuditLog,
  SystemHealth,
  TrendSeries,
} from "./common.types";
export * from "./jobs.types";
export * from "./onboarding.types";
export * from "./recruiter.types";

export interface BuildProps {
  [key: string]: string | number | boolean | null | undefined;
}
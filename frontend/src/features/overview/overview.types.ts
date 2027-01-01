import type {
  DeliveryStatus,
} from "@/features/deliveries/delivery.types";

export interface ProjectStatistics {
  projectId: string;

  totalEvents: number;
  totalDeliveries: number;

  successfulDeliveries: number;
  failedDeliveries: number;
  inProgressDeliveries: number;
  cancelledDeliveries: number;
  completedDeliveries: number;

  successRate: number | null;

  deliveryStatusCounts: Record<
    DeliveryStatus,
    number
  >;

  generatedAt: string;
}

export interface ProjectStatisticsResponse {
  statistics: ProjectStatistics;
}
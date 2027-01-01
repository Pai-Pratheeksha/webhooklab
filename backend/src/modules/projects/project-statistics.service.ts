import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";

export async function getProjectStatistics(
  userId: string,
  projectId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findFirst({
        where: {
          id: projectId,
          ownerId: userId,
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      if (!project) {
        throw new AppError(
          404,
          "Project not found",
          "PROJECT_NOT_FOUND"
        );
      }

      const [totalEvents, deliveryGroups] =
        await Promise.all([
          tx.event.count({
            where: {
              projectId,
            },
          }),

          tx.delivery.groupBy({
            by: ["status"],
            where: {
              projectId,
            },
            _count: {
              _all: true,
            },
          }),
        ]);

      const deliveryStatusCounts = {
        PENDING: 0,
        PROCESSING: 0,
        SUCCEEDED: 0,
        RETRYING: 0,
        FAILED: 0,
        DEAD_LETTER: 0,
        CANCELLED: 0,
      };

      for (const group of deliveryGroups) {
        deliveryStatusCounts[group.status] =
          group._count._all;
      }

      const totalDeliveries = Object.values(
        deliveryStatusCounts
      ).reduce((total, count) => total + count, 0);

      const successfulDeliveries =
        deliveryStatusCounts.SUCCEEDED;

      const failedDeliveries =
        deliveryStatusCounts.FAILED +
        deliveryStatusCounts.DEAD_LETTER;

      const inProgressDeliveries =
        deliveryStatusCounts.PENDING +
        deliveryStatusCounts.PROCESSING +
        deliveryStatusCounts.RETRYING;

      const cancelledDeliveries =
        deliveryStatusCounts.CANCELLED;

      const completedDeliveries =
        successfulDeliveries + failedDeliveries;

      const successRate =
        completedDeliveries > 0
          ? Math.round(
              (successfulDeliveries /
                completedDeliveries) *
                10000
            ) / 100
          : null;

      return {
        projectId,
        totalEvents,
        totalDeliveries,
        successfulDeliveries,
        failedDeliveries,
        inProgressDeliveries,
        cancelledDeliveries,
        completedDeliveries,
        successRate,
        deliveryStatusCounts,
        generatedAt: new Date().toISOString(),
      };
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}
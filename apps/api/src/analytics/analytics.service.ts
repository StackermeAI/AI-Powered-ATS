import { BadRequestException, Injectable } from "@nestjs/common";
import {
  ActivityLogType,
  ApplicationStatus,
  InterviewStatus,
  JobStatus,
} from "@ai-powered-ats/db";

import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { PrismaService } from "../prisma/prisma.service";
import { QueueAnalyticsService } from "../queue/queue-analytics.service";

type AnalyticsJobRecord = {
  id: string;
  title: string;
  status: JobStatus;
  createdAt: Date;
};

type AnalyticsApplicationRecord = {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  source: string | null;
  appliedAt: Date;
  updatedAt: Date;
  score: number | null;
  recruiterRating: number | null;
};

type AnalyticsInterviewRecord = {
  applicationId: string;
  status: InterviewStatus;
  scheduledAt: Date;
};

type AnalyticsScreeningEventRecord = {
  applicationId: string | null;
  createdAt: Date;
  metadata: unknown;
};

type DashboardDataset = {
  jobs: AnalyticsJobRecord[];
  applications: AnalyticsApplicationRecord[];
  interviews: AnalyticsInterviewRecord[];
  screeningEvents: AnalyticsScreeningEventRecord[];
  cachedSnapshot: Awaited<ReturnType<QueueAnalyticsService["getOrganizationAnalyticsSnapshot"]>>;
};

type StageCountMap = Record<ApplicationStatus, number>;

export type DashboardSummaryResponse = {
  generatedAt: string;
  organizationId: string;
  totals: {
    jobs: number;
    draftJobs: number;
    publishedJobs: number;
    closedJobs: number;
    candidates: number;
    applications: number;
    activeApplications: number;
  };
  pipeline: StageCountMap;
  conversion: {
    interviewRate: number;
    offerRate: number;
    hiredRate: number;
    offerAcceptanceRate: number;
  };
  velocity: {
    averageHoursToScreen: number | null;
    openInterviewsNext7Days: number;
  };
  quality: {
    averageAiScore: number | null;
    averageRecruiterRating: number | null;
  };
  cache: {
    generatedAt: string;
    source: "queue-summary";
  } | null;
};

export type DashboardFunnelResponse = {
  generatedAt: string;
  organizationId: string;
  totalApplications: number;
  rejectedCount: number;
  summary: {
    stageConversionCounts: {
      appliedToScreening: number;
      screeningToInterview: number;
      interviewToOffer: number;
      offerToHired: number;
    };
    dropOffCounts: {
      preScreening: number;
      postScreening: number;
      postInterview: number;
      postOffer: number;
    };
    maxStageCount: number;
  };
  stages: Array<{
    stage: ApplicationStatus;
    count: number;
    conversionFromPrevious: number | null;
    conversionFromApplied: number;
    dropOffFromPrevious: number | null;
    visualization: {
      widthPercent: number;
      intensity: number;
      label: string;
    };
  }>;
};

export type DashboardSourcesResponse = {
  generatedAt: string;
  organizationId: string;
  totalSources: number;
  items: Array<{
    source: string;
    totalApplications: number;
    activeApplications: number;
    pipeline: StageCountMap;
    conversion: {
      interviewRate: number;
      offerRate: number;
      hiredRate: number;
    };
    quality: {
      averageAiScore: number | null;
      averageRecruiterRating: number | null;
    };
  }>;
};

export type DashboardJobsResponse = {
  generatedAt: string;
  organizationId: string;
  totalJobs: number;
  summary: {
    totalApplications: number;
    topPerformingJobIds: string[];
  };
  items: Array<{
    jobId: string;
    title: string;
    status: JobStatus;
    createdAt: string;
    totals: {
      applications: number;
      activeApplications: number;
      scheduledInterviews: number;
    };
    pipeline: StageCountMap;
    conversion: {
      interviewRate: number;
      hiredRate: number;
    };
    stageProgress: Array<{
      stage: ApplicationStatus;
      count: number;
      conversionFromApplied: number;
    }>;
    ranking: {
      score: number;
      label: string;
    };
    quality: {
      averageAiScore: number | null;
      averageRecruiterRating: number | null;
    };
  }>;
};

const CORE_FUNNEL_STAGES: ApplicationStatus[] = [
  ApplicationStatus.APPLIED,
  ApplicationStatus.SCREENING,
  ApplicationStatus.INTERVIEW,
  ApplicationStatus.OFFER,
  ApplicationStatus.HIRED,
];

const ANALYTICS_LIMIT_DEFAULT = 5;
const ANALYTICS_LIMIT_MAX = 25;

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queueAnalyticsService: QueueAnalyticsService,
  ) {}

  async getDashboardSummary(currentUser: AuthenticatedUser): Promise<DashboardSummaryResponse> {
    const dataset = await this.loadDashboardDataset(currentUser.organizationId);
    const pipeline = this.buildStageCountMap(dataset.applications);
    const averageHoursToScreen = this.computeAverageHoursToScreen(
      dataset.applications,
      dataset.screeningEvents,
    );
    const totalApplications = dataset.applications.length;
    const reachedInterviewCount =
      pipeline.INTERVIEW + pipeline.OFFER + pipeline.HIRED;
    const reachedOfferCount = pipeline.OFFER + pipeline.HIRED;

    return {
      generatedAt: new Date().toISOString(),
      organizationId: currentUser.organizationId,
      totals: {
        jobs: dataset.jobs.length,
        draftJobs: dataset.cachedSnapshot?.totals.draftJobs
          ?? this.countJobsByStatus(dataset.jobs, JobStatus.DRAFT),
        publishedJobs: dataset.cachedSnapshot?.totals.publishedJobs
          ?? this.countJobsByStatus(dataset.jobs, JobStatus.PUBLISHED),
        closedJobs: this.countJobsByStatus(dataset.jobs, JobStatus.CLOSED),
        candidates: dataset.cachedSnapshot?.totals.candidates
          ?? (await this.prisma.candidate.count({
            where: {
              organizationId: currentUser.organizationId,
            },
          })),
        applications: totalApplications,
        activeApplications: dataset.cachedSnapshot?.totals.activeApplications
          ?? dataset.applications.filter((application) => !this.isTerminalStatus(application.status)).length,
      },
      pipeline,
      conversion: {
        interviewRate: this.toPercentage(reachedInterviewCount, totalApplications),
        offerRate: this.toPercentage(reachedOfferCount, totalApplications),
        hiredRate: this.toPercentage(pipeline.HIRED, totalApplications),
        offerAcceptanceRate: this.toPercentage(pipeline.HIRED, reachedOfferCount),
      },
      velocity: {
        averageHoursToScreen:
          dataset.cachedSnapshot?.velocity.averageHoursToScreen ?? averageHoursToScreen,
        openInterviewsNext7Days:
          dataset.cachedSnapshot?.velocity.openInterviewsNext7Days
          ?? this.countUpcomingOpenInterviews(dataset.interviews),
      },
      quality: {
        averageAiScore: this.computeAverageNumber(
          dataset.applications.map((application) => application.score),
          1,
        ),
        averageRecruiterRating: this.computeAverageNumber(
          dataset.applications.map((application) => application.recruiterRating),
          2,
        ),
      },
      cache: dataset.cachedSnapshot
        ? {
          generatedAt: dataset.cachedSnapshot.generatedAt,
          source: "queue-summary",
        }
        : null,
    };
  }

  async getDashboardFunnel(currentUser: AuthenticatedUser): Promise<DashboardFunnelResponse> {
    const dataset = await this.loadDashboardDataset(currentUser.organizationId);
    const pipeline = this.buildStageCountMap(dataset.applications);
    const maxStageCount = Math.max(...CORE_FUNNEL_STAGES.map((stage) => pipeline[stage]), 0);
    const stageConversionCounts = {
      appliedToScreening: pipeline.SCREENING,
      screeningToInterview: pipeline.INTERVIEW,
      interviewToOffer: pipeline.OFFER,
      offerToHired: pipeline.HIRED,
    };
    const dropOffCounts = {
      preScreening: Math.max(pipeline.APPLIED - pipeline.SCREENING, 0),
      postScreening: Math.max(pipeline.SCREENING - pipeline.INTERVIEW, 0),
      postInterview: Math.max(pipeline.INTERVIEW - pipeline.OFFER, 0),
      postOffer: Math.max(pipeline.OFFER - pipeline.HIRED, 0),
    };

    return {
      generatedAt: new Date().toISOString(),
      organizationId: currentUser.organizationId,
      totalApplications: dataset.applications.length,
      rejectedCount: pipeline.REJECTED,
      summary: {
        stageConversionCounts,
        dropOffCounts,
        maxStageCount,
      },
      stages: CORE_FUNNEL_STAGES.map((stage, index) => {
        const count = pipeline[stage];
        const previousStage = index === 0 ? null : CORE_FUNNEL_STAGES[index - 1];
        const previousCount = previousStage ? pipeline[previousStage] : null;
        const widthPercent = maxStageCount === 0 ? 0 : Number(((count / maxStageCount) * 100).toFixed(1));

        return {
          stage,
          count,
          conversionFromPrevious:
            previousCount === null ? null : this.toPercentage(count, previousCount),
          conversionFromApplied: this.toPercentage(count, pipeline.APPLIED),
          dropOffFromPrevious:
            previousCount === null ? null : Math.max(previousCount - count, 0),
          visualization: {
            widthPercent,
            intensity: widthPercent,
            label: `${count} candidates`,
          },
        };
      }),
    };
  }

  async listDashboardSources(
    currentUser: AuthenticatedUser,
    limit?: string,
  ): Promise<DashboardSourcesResponse> {
    const dataset = await this.loadDashboardDataset(currentUser.organizationId);
    const normalizedLimit = this.normalizeLimit(limit);
    const groups = new Map<string, AnalyticsApplicationRecord[]>();

    for (const application of dataset.applications) {
      const key = this.normalizeSource(application.source);
      const existing = groups.get(key) ?? [];
      existing.push(application);
      groups.set(key, existing);
    }

    const items = [...groups.entries()]
      .map(([source, applications]) => {
        const pipeline = this.buildStageCountMap(applications);
        const reachedInterviewCount =
          pipeline.INTERVIEW + pipeline.OFFER + pipeline.HIRED;
        const reachedOfferCount = pipeline.OFFER + pipeline.HIRED;

        return {
          source,
          totalApplications: applications.length,
          activeApplications: applications.filter((application) => !this.isTerminalStatus(application.status))
            .length,
          pipeline,
          conversion: {
            interviewRate: this.toPercentage(reachedInterviewCount, applications.length),
            offerRate: this.toPercentage(reachedOfferCount, applications.length),
            hiredRate: this.toPercentage(pipeline.HIRED, applications.length),
          },
          quality: {
            averageAiScore: this.computeAverageNumber(
              applications.map((application) => application.score),
              1,
            ),
            averageRecruiterRating: this.computeAverageNumber(
              applications.map((application) => application.recruiterRating),
              2,
            ),
          },
        };
      })
      .sort((left, right) => {
        if (right.totalApplications !== left.totalApplications) {
          return right.totalApplications - left.totalApplications;
        }

        return right.conversion.hiredRate - left.conversion.hiredRate;
      })
      .slice(0, normalizedLimit);

    return {
      generatedAt: new Date().toISOString(),
      organizationId: currentUser.organizationId,
      totalSources: groups.size,
      items,
    };
  }

  async listDashboardJobs(
    currentUser: AuthenticatedUser,
    limit?: string,
  ): Promise<DashboardJobsResponse> {
    const dataset = await this.loadDashboardDataset(currentUser.organizationId);
    const normalizedLimit = this.normalizeLimit(limit);
    const applicationsByJobId = this.groupApplicationsByJobId(dataset.applications);
    const interviewsByApplicationId = this.groupInterviewsByApplicationId(dataset.interviews);

    const rankedItems = dataset.jobs
      .map((job) => {
        const applications = applicationsByJobId.get(job.id) ?? [];
        const pipeline = this.buildStageCountMap(applications);
        const scheduledInterviews = applications.reduce((count, application) => {
          const interviews = interviewsByApplicationId.get(application.id) ?? [];

          return count + interviews.filter((interview) => interview.status === InterviewStatus.SCHEDULED).length;
        }, 0);

        const interviewRate = this.toPercentage(
          pipeline.INTERVIEW + pipeline.OFFER + pipeline.HIRED,
          applications.length,
        );
        const hiredRate = this.toPercentage(pipeline.HIRED, applications.length);
        const rankingScore = Number(
          (
            (applications.length * 0.45)
            + (interviewRate * 0.35)
            + (hiredRate * 0.2)
          ).toFixed(1),
        );

        return {
          jobId: job.id,
          title: job.title,
          status: job.status,
          createdAt: job.createdAt.toISOString(),
          totals: {
            applications: applications.length,
            activeApplications: applications.filter((application) => !this.isTerminalStatus(application.status))
              .length,
            scheduledInterviews,
          },
          pipeline,
          conversion: {
            interviewRate,
            hiredRate,
          },
          stageProgress: [
            ApplicationStatus.APPLIED,
            ApplicationStatus.SCREENING,
            ApplicationStatus.INTERVIEW,
            ApplicationStatus.OFFER,
            ApplicationStatus.HIRED,
          ].map((stage) => ({
            stage,
            count: pipeline[stage],
            conversionFromApplied: this.toPercentage(pipeline[stage], pipeline.APPLIED),
          })),
          ranking: {
            score: rankingScore,
            label: rankingScore >= 60 ? "Top-performing" : rankingScore >= 30 ? "Promising" : "Emerging",
          },
          quality: {
            averageAiScore: this.computeAverageNumber(
              applications.map((application) => application.score),
              1,
            ),
            averageRecruiterRating: this.computeAverageNumber(
              applications.map((application) => application.recruiterRating),
              2,
            ),
          },
        };
      })
      .sort((left, right) => {
        if (right.ranking.score !== left.ranking.score) {
          return right.ranking.score - left.ranking.score;
        }

        if (right.totals.applications !== left.totals.applications) {
          return right.totals.applications - left.totals.applications;
        }

        return right.conversion.hiredRate - left.conversion.hiredRate;
      });
    const items = rankedItems.slice(0, normalizedLimit);

    return {
      generatedAt: new Date().toISOString(),
      organizationId: currentUser.organizationId,
      totalJobs: dataset.jobs.length,
      summary: {
        totalApplications: dataset.applications.length,
        topPerformingJobIds: rankedItems.slice(0, 3).map((item) => item.jobId),
      },
      items,
    };
  }

  private async loadDashboardDataset(organizationId: string): Promise<DashboardDataset> {
    const [jobs, applications, interviews, screeningEvents, cachedSnapshot] = await Promise.all([
      this.prisma.job.findMany({
        where: {
          organizationId,
        },
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true,
        },
      }),
      this.prisma.application.findMany({
        where: {
          job: {
            organizationId,
          },
        },
        select: {
          id: true,
          jobId: true,
          status: true,
          source: true,
          appliedAt: true,
          updatedAt: true,
          score: true,
          recruiterRating: true,
        },
      }),
      this.prisma.interview.findMany({
        where: {
          application: {
            job: {
              organizationId,
            },
          },
        },
        select: {
          applicationId: true,
          status: true,
          scheduledAt: true,
        },
      }),
      this.prisma.activityLog.findMany({
        where: {
          type: ActivityLogType.APPLICATION_STAGE_CHANGED,
          application: {
            job: {
              organizationId,
            },
          },
        },
        select: {
          applicationId: true,
          createdAt: true,
          metadata: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      }),
      this.queueAnalyticsService.getOrganizationAnalyticsSnapshot(organizationId),
    ]);

    return {
      jobs,
      applications,
      interviews,
      screeningEvents,
      cachedSnapshot,
    };
  }

  private buildStageCountMap(applications: AnalyticsApplicationRecord[]): StageCountMap {
    const counts: StageCountMap = {
      APPLIED: 0,
      SCREENING: 0,
      INTERVIEW: 0,
      OFFER: 0,
      REJECTED: 0,
      HIRED: 0,
    };

    for (const application of applications) {
      counts[application.status] += 1;
    }

    return counts;
  }

  private computeAverageHoursToScreen(
    applications: AnalyticsApplicationRecord[],
    screeningEvents: AnalyticsScreeningEventRecord[],
  ) {
    const appliedAtByApplicationId = new Map(
      applications.map((application) => [application.id, application.appliedAt] as const),
    );
    const firstScreeningByApplicationId = new Map<string, Date>();

    for (const event of screeningEvents) {
      if (!event.applicationId || firstScreeningByApplicationId.has(event.applicationId)) {
        continue;
      }

      if (this.readStageChangedTarget(event.metadata) !== ApplicationStatus.SCREENING) {
        continue;
      }

      firstScreeningByApplicationId.set(event.applicationId, event.createdAt);
    }

    const durationsInHours = [...firstScreeningByApplicationId.entries()]
      .map(([applicationId, screenedAt]) => {
        const appliedAt = appliedAtByApplicationId.get(applicationId);

        if (!appliedAt) {
          return null;
        }

        const diffInHours = (screenedAt.getTime() - appliedAt.getTime()) / (1000 * 60 * 60);

        return diffInHours >= 0 ? diffInHours : null;
      })
      .filter((value): value is number => value !== null);

    return this.computeAverageNumber(durationsInHours, 1);
  }

  private countUpcomingOpenInterviews(interviews: AnalyticsInterviewRecord[]) {
    const now = new Date();
    const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    return interviews.filter(
      (interview) =>
        interview.status === InterviewStatus.SCHEDULED
        && interview.scheduledAt >= now
        && interview.scheduledAt <= next7Days,
    ).length;
  }

  private computeAverageNumber(values: Array<number | null>, fractionDigits: number) {
    const numericValues = values.filter((value): value is number => value !== null);

    if (numericValues.length === 0) {
      return null;
    }

    const total = numericValues.reduce((sum, value) => sum + value, 0);
    const average = total / numericValues.length;

    return Number(average.toFixed(fractionDigits));
  }

  private normalizeSource(source: string | null) {
    if (!source || source.trim().length === 0) {
      return "Unknown";
    }

    return source.trim();
  }

  private normalizeLimit(limit: string | undefined) {
    if (limit === undefined) {
      return ANALYTICS_LIMIT_DEFAULT;
    }

    const parsedLimit = Number.parseInt(limit, 10);

    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > ANALYTICS_LIMIT_MAX) {
      throw new BadRequestException(
        `limit must be an integer between 1 and ${ANALYTICS_LIMIT_MAX}`,
      );
    }

    return parsedLimit;
  }

  private groupApplicationsByJobId(applications: AnalyticsApplicationRecord[]) {
    const groups = new Map<string, AnalyticsApplicationRecord[]>();

    for (const application of applications) {
      const existing = groups.get(application.jobId) ?? [];
      existing.push(application);
      groups.set(application.jobId, existing);
    }

    return groups;
  }

  private groupInterviewsByApplicationId(interviews: AnalyticsInterviewRecord[]) {
    const groups = new Map<string, AnalyticsInterviewRecord[]>();

    for (const interview of interviews) {
      const existing = groups.get(interview.applicationId) ?? [];
      existing.push(interview);
      groups.set(interview.applicationId, existing);
    }

    return groups;
  }

  private countJobsByStatus(jobs: AnalyticsJobRecord[], status: JobStatus) {
    return jobs.filter((job) => job.status === status).length;
  }

  private isTerminalStatus(status: ApplicationStatus) {
    return status === ApplicationStatus.HIRED || status === ApplicationStatus.REJECTED;
  }

  private toPercentage(numerator: number, denominator: number) {
    if (denominator <= 0) {
      return 0;
    }

    return Number(((numerator / denominator) * 100).toFixed(1));
  }

  private readStageChangedTarget(metadata: unknown) {
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      return null;
    }

    const value = (metadata as Record<string, unknown>).toStatus;

    return typeof value === "string" && Object.values(ApplicationStatus).includes(value as ApplicationStatus)
      ? (value as ApplicationStatus)
      : null;
  }
}

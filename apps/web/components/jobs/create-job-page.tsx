"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CreateJobInput } from "@/lib/jobs";
import { useJobs } from "@/hooks/useJobs";
import { JobForm } from "./job-form";

export function CreateJobPage() {
  const router = useRouter();
  const { checkJobSlugAvailability, createJob } = useJobs();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleCreateJob(input: CreateJobInput) {
    setIsSubmitting(true);

    try {
      const job = await createJob(input);
      router.push(`/dashboard/jobs/${job.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="dashboard-page">
      <JobForm
        cancelHref="/dashboard/jobs"
        helperText="Add the core role information first. You can fine-tune wording and publish timing once the draft is saved."
        isSubmitting={isSubmitting}
        mode="create"
        onCheckSlugAvailability={checkJobSlugAvailability}
        onSubmit={handleCreateJob}
        submitLabel="Create draft job"
      />
    </div>
  );
}

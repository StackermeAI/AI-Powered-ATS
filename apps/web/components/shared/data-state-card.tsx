"use client";

import { DataState } from "./data-state";
import type { ReactNode } from "react";

type DataStateCardProps = {
  title: string;
  description: string;
  actionLabel?: string;
  children?: ReactNode;
  onAction?: () => void;
  tone?: "default" | "danger" | "success";
};

export function DataStateCard({
  title,
  description,
  actionLabel,
  children,
  onAction,
  tone = "default",
}: DataStateCardProps) {
  return (
    <DataState
      actionLabel={actionLabel}
      description={description}
      onAction={onAction}
      title={title}
      tone={tone}
    >
      {children}
    </DataState>
  );
}

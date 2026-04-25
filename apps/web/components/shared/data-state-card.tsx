"use client";

import { DataState } from "./data-state";

type DataStateCardProps = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function DataStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: DataStateCardProps) {
  return (
    <DataState
      actionLabel={actionLabel}
      description={description}
      onAction={onAction}
      title={title}
    />
  );
}

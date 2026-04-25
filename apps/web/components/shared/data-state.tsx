"use client";

import type { ReactNode } from "react";

import { Button } from "./button";

type DataStateProps = {
  actionLabel?: string;
  children?: ReactNode;
  description: string;
  onAction?: () => void;
  title: string;
  tone?: "default" | "danger" | "success";
};

export function DataState({
  actionLabel,
  children,
  description,
  onAction,
  title,
  tone = "default",
}: DataStateProps) {
  return (
    <section className={`ui-data-state ui-data-state-${tone}`}>
      <div className="ui-data-state-mark" aria-hidden="true">
        {tone === "danger" ? "!" : tone === "success" ? "✓" : "i"}
      </div>
      <div className="ui-data-state-copy">
        <h3>{title}</h3>
        <p>{description}</p>
        {children}
      </div>
      {actionLabel && onAction ? (
        <Button onClick={onAction} variant={tone === "danger" ? "danger" : "primary"}>
          {actionLabel}
        </Button>
      ) : null}
    </section>
  );
}


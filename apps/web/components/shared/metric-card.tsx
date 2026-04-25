import type { ReactNode } from "react";

import { Badge } from "./badge";
import { Card } from "./card";

type MetricCardProps = {
  body?: string;
  label: string;
  meta?: ReactNode;
  tone?: "neutral" | "accent" | "success" | "danger" | "warning" | "info";
  trend?: string;
  value: ReactNode;
};

export function MetricCard({
  body,
  label,
  meta,
  tone = "accent",
  trend,
  value,
}: MetricCardProps) {
  return (
    <Card className="ui-metric-card">
      <div className="ui-metric-card-top">
        <h3>{label}</h3>
        {meta}
      </div>
      <div className="ui-metric-value">{value}</div>
      {trend ? <Badge tone={tone}>{trend}</Badge> : null}
      {body ? <p>{body}</p> : null}
    </Card>
  );
}


"use client";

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
    <section className="section-card jobs-empty-state data-state-card">
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && onAction ? (
        <button className="hero-primary" onClick={onAction} type="button">
          {actionLabel}
        </button>
      ) : null}
    </section>
  );
}

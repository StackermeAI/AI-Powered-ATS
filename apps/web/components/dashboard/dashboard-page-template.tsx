import { Badge, Button, Card, MetricCard, PageHeader } from "@/components/shared";

type Metric = {
  label: string;
  value: string;
  trend: string;
  body: string;
};

type ListItem = {
  title: string;
  meta: string;
  pill: string;
};

type DashboardPageTemplateProps = {
  title: string;
  description: string;
  accentLabel: string;
  highlights: string[];
  metrics: Metric[];
  primaryItems: ListItem[];
  secondaryItems: ListItem[];
};

export function DashboardPageTemplate({
  title,
  description,
  accentLabel,
  highlights,
  metrics,
  primaryItems,
  secondaryItems,
}: DashboardPageTemplateProps) {
  return (
    <div className="dashboard-page">
      <Card as="section" className="workflow-card">
        <PageHeader
          actions={
          <>
            <Button type="button">
              Focus today&apos;s work
            </Button>
            <Button type="button" variant="secondary">
              Review team queue
            </Button>
          </>
          }
          description={description}
          eyebrow={accentLabel}
          title={title}
        />
        <aside className="hero-aside">
          <Badge tone="info">{accentLabel}</Badge>
          <ul>
            {highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </aside>
      </Card>

      <section className="section-grid">
        {metrics.map((metric) => (
          <MetricCard
            body={metric.body}
            key={metric.label}
            label={metric.label}
            tone="success"
            trend={metric.trend}
            value={metric.value}
          />
        ))}
      </section>

      <section className="dashboard-grid">
        <Card className="workflow-card">
          <div className="section-heading">
            <div>
              <h2>Current Focus</h2>
              <p>High-signal work the recruiter team should move next.</p>
            </div>
            <Badge tone="accent">Priority</Badge>
          </div>
          <div className="line-item-list">
            {primaryItems.map((item) => (
              <div className="line-item" key={item.title}>
                <div className="line-item-copy">
                  <div className="line-item-title">{item.title}</div>
                  <div className="line-item-meta">{item.meta}</div>
                </div>
                <Badge>{item.pill}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="timeline-card">
          <h3>Recruiter Radar</h3>
          <p>Signals the shell keeps visible while richer data views are still coming online.</p>
          <ul className="timeline-list">
            {secondaryItems.map((item) => (
              <li key={item.title}>
                <div className="line-item-title">{item.title}</div>
                <div className="line-item-meta">{item.meta}</div>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  );
}

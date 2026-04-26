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
      <section className="hero-card">
        <div className="hero-copy">
          <h2>{title}</h2>
          <p>{description}</p>
          <div className="hero-actions">
            <button className="hero-primary" type="button">
              Focus today&apos;s work
            </button>
            <button className="hero-secondary" type="button">
              Review team queue
            </button>
          </div>
        </div>
        <aside className="hero-aside">
          <span className="section-badge">{accentLabel}</span>
          <ul>
            {highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </aside>
      </section>

      <section className="section-grid">
        {metrics.map((metric) => (
          <article className="metric-card" key={metric.label}>
            <h3>{metric.label}</h3>
            <div className="metric-value">{metric.value}</div>
            <div className="metric-trend">{metric.trend}</div>
            <p>{metric.body}</p>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="section-card">
          <div className="section-heading">
            <div>
              <h2>Current Focus</h2>
              <p>High-signal work the recruiter team should move next.</p>
            </div>
            <span className="section-badge">Priority</span>
          </div>
          <div className="line-item-list">
            {primaryItems.length > 0 ? (
              primaryItems.map((item) => (
                <div className="line-item" key={item.title}>
                  <div className="line-item-copy">
                    <div className="line-item-title">{item.title}</div>
                    <div className="line-item-meta">{item.meta}</div>
                  </div>
                  <span className="line-item-pill">{item.pill}</span>
                </div>
              ))
            ) : (
              <div className="line-item">
                <div className="line-item-copy">
                  <div className="line-item-title">No current focus items</div>
                  <div className="line-item-meta">New activity will appear here when it is available.</div>
                </div>
              </div>
            )}
          </div>
        </article>

        <article className="timeline-card">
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
        </article>
      </section>
    </div>
  );
}

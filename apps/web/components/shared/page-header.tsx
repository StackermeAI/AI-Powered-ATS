import type { ReactNode } from "react";

type PageHeaderProps = {
  actions?: ReactNode;
  eyebrow?: string;
  description?: string;
  meta?: ReactNode;
  title: string;
};

export function PageHeader({ actions, description, eyebrow, meta, title }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div className="ui-page-header-copy">
        {eyebrow ? <span className="ui-eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {meta || actions ? (
        <div className="ui-page-header-side">
          {meta}
          {actions ? <div className="ui-page-header-actions">{actions}</div> : null}
        </div>
      ) : null}
    </header>
  );
}


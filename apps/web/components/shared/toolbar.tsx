import type { HTMLAttributes, ReactNode } from "react";

type ToolbarProps = HTMLAttributes<HTMLDivElement> & {
  actions?: ReactNode;
  children: ReactNode;
};

export function Toolbar({ actions, children, className, ...props }: ToolbarProps) {
  return (
    <div className={["ui-toolbar", className ?? ""].filter(Boolean).join(" ")} {...props}>
      <div className="ui-toolbar-fields">{children}</div>
      {actions ? <div className="ui-toolbar-actions">{actions}</div> : null}
    </div>
  );
}


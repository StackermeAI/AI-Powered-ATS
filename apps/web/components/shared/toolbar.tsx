import type { HTMLAttributes, ReactNode } from "react";

type ToolbarProps = HTMLAttributes<HTMLDivElement> & {
  actions?: ReactNode;
  children: ReactNode;
  fieldsClassName?: string;
};

export function Toolbar({ actions, children, className, fieldsClassName, ...props }: ToolbarProps) {
  return (
    <div className={["ui-toolbar", className ?? ""].filter(Boolean).join(" ")} {...props}>
      <div className={["ui-toolbar-fields", fieldsClassName ?? ""].filter(Boolean).join(" ")}>{children}</div>
      {actions ? <div className="ui-toolbar-actions">{actions}</div> : null}
    </div>
  );
}

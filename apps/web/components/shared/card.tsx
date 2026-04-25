import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "article" | "section" | "div";
  children: ReactNode;
  tone?: "default" | "strong" | "soft" | "dark";
};

export function Card({
  as: Component = "article",
  children,
  className,
  tone = "default",
  ...props
}: CardProps) {
  return (
    <Component className={["ui-card", `ui-card-${tone}`, className ?? ""].filter(Boolean).join(" ")} {...props}>
      {children}
    </Component>
  );
}


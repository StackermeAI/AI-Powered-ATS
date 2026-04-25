"use client";

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

type ButtonVariant = "primary" | "secondary" | "tertiary" | "danger";
type ButtonSize = "sm" | "md" | "lg";

type BaseButtonProps = {
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
  isLoading?: boolean;
  size?: ButtonSize;
  variant?: ButtonVariant;
};

type NativeButtonProps = BaseButtonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: never;
  };

type LinkButtonProps = BaseButtonProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

type ButtonProps = NativeButtonProps | LinkButtonProps;

function getButtonClassName({
  className,
  isLoading,
  size = "md",
  variant = "primary",
}: Pick<BaseButtonProps, "className" | "isLoading" | "size" | "variant">) {
  return [
    "ui-button",
    `ui-button-${variant}`,
    `ui-button-${size}`,
    isLoading ? "is-loading" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function Button(props: ButtonProps) {
  const { children, className, icon, isLoading = false, size = "md", variant = "primary" } = props;
  const content = (
    <>
      {icon ? <span className="ui-button-icon">{icon}</span> : null}
      <span>{isLoading ? "Working..." : children}</span>
    </>
  );
  const buttonClassName = getButtonClassName({ className, isLoading, size, variant });

  if ("href" in props && props.href) {
    const {
      children: _children,
      className: _className,
      icon: _icon,
      isLoading: _isLoading,
      size: _size,
      variant: _variant,
      href,
      ...linkProps
    } = props;

    return (
      <Link className={buttonClassName} href={href} {...linkProps}>
        {content}
      </Link>
    );
  }

  const nativeProps = props as NativeButtonProps;
  const {
    children: _children,
    className: _className,
    icon: _icon,
    isLoading: _isLoading,
    size: _size,
    variant: _variant,
    ...buttonProps
  } = nativeProps;

  return (
    <button
      className={buttonClassName}
      disabled={isLoading || buttonProps.disabled}
      type={buttonProps.type ?? "button"}
      {...buttonProps}
    >
      {content}
    </button>
  );
}

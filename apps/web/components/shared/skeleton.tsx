type SkeletonProps = {
  className?: string;
  height?: number;
  width?: number | string;
};

export function Skeleton({ className, height, width }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={["ui-skeleton", className ?? ""].filter(Boolean).join(" ")}
      style={{
        height: height ? `${height}px` : undefined,
        width: typeof width === "number" ? `${width}px` : width,
      }}
    />
  );
}


export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, Math.max(0, maxLength - 3))}...`;
}

export function toTitleCase(value: string) {
  return value.replace(/\w\S*/g, (segment) => {
    return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
  });
}

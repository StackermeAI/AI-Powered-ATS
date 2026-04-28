type MetricLabels = Record<string, string | number | boolean | null | undefined>;

type MetricKind = "counter" | "gauge" | "histogram";

type MetricDefinition = {
  help: string;
  kind: MetricKind;
  name: string;
};

type MetricSample = {
  labels: Record<string, string>;
  name: string;
  value: number;
};

function labelKey(labels: Record<string, string>) {
  return JSON.stringify(Object.entries(labels).sort(([left], [right]) => left.localeCompare(right)));
}

function normalizeLabels(labels: MetricLabels = {}) {
  return Object.fromEntries(
    Object.entries(labels)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => [key, String(value)]),
  );
}

function escapeLabelValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

function renderLabels(labels: Record<string, string>) {
  const entries = Object.entries(labels);

  if (entries.length === 0) {
    return "";
  }

  return `{${entries.map(([key, value]) => `${key}="${escapeLabelValue(value)}"`).join(",")}}`;
}

export class MetricsRegistry {
  private readonly definitions = new Map<string, MetricDefinition>();
  private readonly samples = new Map<string, Map<string, MetricSample>>();

  counter(name: string, help: string, labels?: MetricLabels, value = 1) {
    this.add("counter", name, help, labels, value);
  }

  gauge(name: string, help: string, labels: MetricLabels | undefined, value: number) {
    this.set("gauge", name, help, labels, value);
  }

  histogram(name: string, help: string, labels: MetricLabels | undefined, value: number) {
    const buckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
    const bucketLabels = normalizeLabels(labels);

    for (const bucket of buckets) {
      this.add("histogram", name, help, { ...bucketLabels, le: bucket }, value <= bucket ? 1 : 0, `${name}_bucket`);
    }

    this.add("histogram", name, help, { ...bucketLabels, le: "+Inf" }, 1, `${name}_bucket`);
    this.add("histogram", name, help, labels, 1, `${name}_count`);
    this.add("histogram", name, help, labels, value, `${name}_sum`);
  }

  render() {
    this.collectProcessMetrics();

    const lines: string[] = [];

    for (const definition of this.definitions.values()) {
      lines.push(`# HELP ${definition.name} ${definition.help}`);
      lines.push(`# TYPE ${definition.name} ${definition.kind}`);

      for (const sample of this.samples.get(definition.name)?.values() ?? []) {
        lines.push(`${sample.name}${renderLabels(sample.labels)} ${sample.value}`);
      }
    }

    return `${lines.join("\n")}\n`;
  }

  private add(
    kind: MetricKind,
    name: string,
    help: string,
    labels: MetricLabels | undefined,
    value: number,
    sampleName = name,
  ) {
    const normalizedLabels = normalizeLabels(labels);
    const samples = this.ensureMetric(kind, name, help);
    const key = `${sampleName}:${labelKey(normalizedLabels)}`;
    const sample = samples.get(key) ?? { labels: normalizedLabels, name: sampleName, value: 0 };
    sample.value += value;
    samples.set(key, sample);
  }

  private set(kind: MetricKind, name: string, help: string, labels: MetricLabels | undefined, value: number) {
    const normalizedLabels = normalizeLabels(labels);
    const samples = this.ensureMetric(kind, name, help);
    samples.set(labelKey(normalizedLabels), { labels: normalizedLabels, name, value });
  }

  private ensureMetric(kind: MetricKind, name: string, help: string) {
    this.definitions.set(name, { help, kind, name });

    if (!this.samples.has(name)) {
      this.samples.set(name, new Map());
    }

    return this.samples.get(name)!;
  }

  private collectProcessMetrics() {
    const memory = process.memoryUsage();
    this.gauge("process_uptime_seconds", "Process uptime in seconds", undefined, Math.round(process.uptime()));
    this.gauge("process_memory_heap_used_bytes", "Process heap used in bytes", undefined, memory.heapUsed);
    this.gauge("process_memory_rss_bytes", "Process resident set size in bytes", undefined, memory.rss);
  }
}

export const metrics = new MetricsRegistry();

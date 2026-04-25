import { Card } from "./card";

type AIScoreCardProps = {
  label: string;
  score: number | null;
  summary?: string | null;
  tone?: "default" | "strong";
};

function formatScore(score: number | null) {
  return score === null ? "Pending" : `${Math.round(score)}/100`;
}

export function AIScoreCard({ label, score, summary, tone = "default" }: AIScoreCardProps) {
  return (
    <Card className="ui-ai-score-card" tone={tone === "strong" ? "strong" : "default"}>
      <span>{label}</span>
      <strong>{formatScore(score)}</strong>
      {summary ? <p>{summary}</p> : <p>AI signal will appear when scoring is available.</p>}
    </Card>
  );
}


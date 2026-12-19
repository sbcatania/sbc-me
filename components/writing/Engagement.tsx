export function Engagement({ likes, comments }: { likes: number; comments: number }) {
  const parts = [`\u2661 ${likes}`];
  if (comments) parts.push(`${comments} ${comments === 1 ? "comment" : "comments"}`);
  return <span>{parts.join(" \u00B7 ")}</span>;
}

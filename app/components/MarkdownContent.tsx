import { Fragment, type ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^\s)]+\))/g);
  return parts.filter(Boolean).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-sky-400/10 px-1 py-0.5 font-mono text-[0.85em] text-sky-300">{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-sky-300">{link[1]}</a>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }
    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith("```")) code.push(lines[index++]);
      index += 1;
      blocks.push(<pre key={blocks.length} className="overflow-x-auto rounded-xl border border-sky-400/20 bg-background/80 p-3 text-xs leading-relaxed"><code data-language={language || undefined}>{code.join("\n")}</code></pre>);
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)/);
    if (heading) {
      const Tag = (`h${heading[1].length}` as "h1" | "h2" | "h3");
      blocks.push(<Tag key={blocks.length} className="font-semibold text-foreground first:mt-0">{inline(heading[2])}</Tag>);
      index += 1;
      continue;
    }
    const isBullet = /^[-*]\s+/.test(line);
    const isOrdered = /^\d+[.)]\s+/.test(line);
    if (isBullet || isOrdered) {
      const items: string[] = [];
      const expression = isBullet ? /^[-*]\s+/ : /^\d+[.)]\s+/;
      while (index < lines.length && expression.test(lines[index])) items.push(lines[index++].replace(expression, ""));
      const List = isOrdered ? "ol" : "ul";
      blocks.push(<List key={blocks.length} className={isOrdered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}>{items.map((item, itemIndex) => <li key={itemIndex}>{inline(item)}</li>)}</List>);
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !lines[index].startsWith("```") && !/^(#{1,3})\s+/.test(lines[index]) && !/^[-*]\s+/.test(lines[index]) && !/^\d+[.)]\s+/.test(lines[index])) paragraph.push(lines[index++]);
    blocks.push(<p key={blocks.length} className="leading-6">{inline(paragraph.join(" "))}</p>);
  }

  return <div className="space-y-3 text-sm text-muted-foreground">{blocks}</div>;
}

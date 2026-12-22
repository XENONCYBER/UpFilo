/** Marks every match of `query` in `text`. Safe for any typed characters. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim().toLowerCase();
  if (!needle) return <>{text}</>;

  const parts: React.ReactNode[] = [];
  const haystack = text.toLowerCase();
  let from = 0;
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark
        key={at}
        className="rounded-sm bg-brand-soft font-semibold text-brand-deep"
      >
        {text.slice(at, at + needle.length)}
      </mark>
    );
    from = at + needle.length;
    at = haystack.indexOf(needle, from);
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}

/** Trims long text so the first match stays visible. */
export function excerptAround(text: string, query: string, length = 160) {
  const at = text.toLowerCase().indexOf(query.trim().toLowerCase());
  const start = at > length * 0.6 ? at - Math.floor(length * 0.3) : 0;
  const slice = text.slice(start, start + length);
  return `${start > 0 ? "…" : ""}${slice}${start + length < text.length ? "…" : ""}`;
}

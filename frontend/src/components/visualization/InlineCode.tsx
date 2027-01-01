/** Author text with `code` spans; nothing else of Markdown is interpreted. */
export function InlineCode({ children }: { children: string }) {
  return children.split(/`([^`]+)`/).map((part, i) =>
    i % 2 === 1 ? (
      <code key={i} className="break-words font-mono">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

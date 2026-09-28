import { X } from "lucide-react";
import { useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from "react";

interface TagFieldProps {
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  /** Small helper line rendered under the field. Wired to the input via aria-describedby. */
  hint?: string;
  className?: string;
  id?: string;
}

/**
 * Comma/Enter-committed tag field.
 *
 * Values are held as chips so the committed list and the in-progress text stay
 * separate state. Committing parse the draft only on an explicit boundary
 * (Enter, comma, paste, blur) — never on every keystroke — so partial input can
 * never be silently rewritten. Multi-word values ("low carb") are preserved
 * because only commas and newlines are treated as delimiters.
 */
export function TagField({ value, onChange, placeholder, hint, className, id }: TagFieldProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = hint ? `${id ?? "tag-field"}-hint` : undefined;

  const commitTokens = (tokens: string[]) => {
    const additions = tokens.map((token) => token.trim()).filter(Boolean);
    if (additions.length === 0) return;
    const next = [...value];
    for (const addition of additions) {
      if (!next.some((existing) => existing.toLowerCase() === addition.toLowerCase())) {
        next.push(addition);
      }
    }
    if (next.length !== value.length) onChange(next);
  };

  const commitDraft = () => {
    if (draft.trim()) commitTokens([draft]);
    setDraft("");
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    if (!raw.includes(",")) {
      setDraft(raw);
      return;
    }
    const parts = raw.split(",");
    const tail = parts.pop() ?? "";
    commitTokens(parts);
    setDraft(tail);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitDraft();
      return;
    }
    if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
      return;
    }
    if (event.key === "Tab" && draft.trim()) {
      // Commit without preventing default so focus still moves on.
      commitDraft();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (draft !== "" || !/[,\n]/.test(text)) return; // let the default paste fall through to handleChange
    event.preventDefault();
    commitTokens(text.split(/[,\n]/));
    setDraft("");
  };

  const removeTag = (tag: string) => onChange(value.filter((existing) => existing !== tag));

  return (
    <div className={className}>
      <div
        onClick={(event) => {
          if (event.target === event.currentTarget) inputRef.current?.focus();
        }}
        className="flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-none border border-[#E4E2DD] bg-white px-2 py-1.5 focus-within:border-[#898479]"
      >
        {value.map((tag, index) => (
          <span
            key={`${tag}:${index}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#E6E5E0] bg-white px-2.5 py-1 text-xs font-medium text-[#424242]"
          >
            {tag}
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={() => removeTag(tag)}
              className="text-[#9A958D] transition-colors hover:text-[#0A0A0A]"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={draft}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={commitDraft}
          onPaste={handlePaste}
          placeholder={value.length === 0 ? placeholder : undefined}
          aria-describedby={hintId}
          className="min-w-[10ch] flex-1 border-0 bg-transparent p-0.5 font-[var(--bb-font-sans)] text-[14px] text-[#171717] outline-none placeholder:text-[#9A958D]"
        />
      </div>
      {hint ? (
        <p className="mt-2 bb-mut" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

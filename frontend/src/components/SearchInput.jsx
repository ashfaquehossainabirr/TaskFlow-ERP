import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

// A text input that reports changes to the parent only after the user has
// stopped typing for `delay` ms. The input itself stays instantly responsive
// (no lag while typing) — only the value handed back via onChange is debounced,
// so expensive work like filtering a table doesn't re-run on every keystroke.
export default function SearchInput({
  value = '',
  onChange,
  placeholder = 'Search…',
  delay = 300,
  maxWidth = 420,
  style,
}) {
  const [text, setText] = useState(value);

  // Keep in sync if the parent resets the value externally (e.g. a "clear filters" action).
  useEffect(() => {
    setText(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== value) onChange(text);
    }, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, delay]);

  return (
    <div className="search-input" style={{ maxWidth, ...style }}>
      <Search size={15} className="search-input-icon" aria-hidden="true" />
      <input
        type="text"
        className="field"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {text && (
        <button type="button" className="search-input-clear" onClick={() => setText('')} aria-label="Clear search">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

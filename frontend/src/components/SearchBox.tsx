interface Props {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBox({ value, onChange }: Props) {
  return (
    <input
      type="search"
      className="search-box"
      aria-label="Search tasks"
      placeholder="Search tasks…"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

interface Props {
  count: number;
  onClear: () => void;
}

export function ClearCompletedButton({ count, onClear }: Props) {
  if (count === 0) return null;
  return (
    <button type="button" className="clear-completed" onClick={onClear}>
      Clear completed ({count})
    </button>
  );
}

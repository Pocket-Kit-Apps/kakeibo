export function Donut({
  slices,
  label,
}: {
  slices: { id: string; value: number; color: string }[];
  label: string;
}) {
  const total = slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0);
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <svg viewBox="0 0 42 42" className="size-28 shrink-0 -rotate-90" role="img" aria-label={label}>
      <circle cx="21" cy="21" r={radius} fill="none" stroke="var(--rule)" strokeWidth="5" />
      {total > 0
        ? slices.map((slice) => {
            if (slice.value <= 0) return null;
            const length = (slice.value / total) * circumference;
            const circle = (
              <circle
                key={slice.id}
                cx="21"
                cy="21"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="5"
                strokeDasharray={`${Math.max(length - 0.4, 0)} ${circumference}`}
                strokeDashoffset={-offset}
              />
            );
            offset += length;
            return circle;
          })
        : null}
    </svg>
  );
}

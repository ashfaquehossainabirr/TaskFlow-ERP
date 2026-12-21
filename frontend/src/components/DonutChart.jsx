import { formatCount } from '../utils/formatCount';

/**
 * Filled ring slice between two fractions (0-1) of the circle, starting at 12 o'clock.
 * Drawn as a shape rather than a dashed stroke: dashes can leave a visible notch
 * where the circle's start and end points meet.
 */
function slicePath(center, outer, inner, from, to) {
  const point = (r, fraction) => {
    const angle = fraction * 2 * Math.PI - Math.PI / 2;
    return `${center + r * Math.cos(angle)} ${center + r * Math.sin(angle)}`;
  };
  const largeArc = to - from > 0.5 ? 1 : 0;
  return [
    `M ${point(outer, from)}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${point(outer, to)}`,
    `L ${point(inner, to)}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${point(inner, from)}`,
    'Z',
  ].join(' ');
}

export default function DonutChart({ segments, size = 160, thickness = 20, centerLabel, centerSubLabel }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = (size - thickness) / 2;
  const center = size / 2;
  let cumulative = 0;
  
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      <svg
        width={size}
        height={size}
        role="img"
        aria-label="Donut chart"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--bg-inset)"
          strokeWidth={thickness}
        />

        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => {
              const fraction = s.value / total;
              const start = cumulative;
              cumulative += fraction;
              const title = <title>{`${s.label}: ${formatCount(s.value)}`}</title>;

              // A single slice covering everything is just a full ring.
              if (fraction === 1) {
                return (
                  <circle
                    key={s.label}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={thickness}
                  >
                    {title}
                  </circle>
                );
              }

              return (
                <path
                  key={s.label}
                  d={slicePath(center, size / 2, size / 2 - thickness, start, cumulative)}
                  fill={s.color}
                >
                  {title}
                </path>
              );
            })}
      </svg>

      {(centerLabel || centerSubLabel) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {centerLabel && (
            <span
              className="mono"
              style={{
                fontSize: 26,
                fontWeight: 700,
                color: 'var(--text-primary)',
                lineHeight: 1,
              }}
            >
              {centerLabel}
            </span>
          )}
          {centerSubLabel && (
            <span
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                marginTop: 4,
              }}
            >
              {centerSubLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

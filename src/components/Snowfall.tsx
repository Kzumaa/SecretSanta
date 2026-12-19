const FLAKES = [
  { left: '4%', size: 4, delay: '0s', duration: '14s' },
  { left: '11%', size: 6, delay: '-5s', duration: '18s' },
  { left: '19%', size: 3, delay: '-2s', duration: '12s' },
  { left: '27%', size: 5, delay: '-9s', duration: '16s' },
  { left: '35%', size: 4, delay: '-3s', duration: '15s' },
  { left: '44%', size: 6, delay: '-11s', duration: '20s' },
  { left: '53%', size: 3, delay: '-6s', duration: '13s' },
  { left: '61%', size: 5, delay: '-1s', duration: '17s' },
  { left: '69%', size: 4, delay: '-8s', duration: '15s' },
  { left: '77%', size: 6, delay: '-4s', duration: '19s' },
  { left: '84%', size: 3, delay: '-12s', duration: '13s' },
  { left: '92%', size: 5, delay: '-7s', duration: '16s' },
];

export function Snowfall() {
  return (
    <div className="snow-layer" aria-hidden="true">
      {FLAKES.map((flake, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
          }}
        />
      ))}
    </div>
  );
}

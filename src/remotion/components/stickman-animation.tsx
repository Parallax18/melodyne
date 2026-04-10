import { useCurrentFrame, interpolate } from "remotion"

interface StickmanAnimationProps {
  width: number
  height: number
  hasNewLine?: boolean
}

export function StickmanAnimation({
  width,
  height,
  hasNewLine = false,
}: StickmanAnimationProps) {
  const frame = useCurrentFrame()

  // Breathing oscillation (every ~90 frames)
  const breathe = interpolate(
    Math.sin((frame / 90) * Math.PI * 2),
    [-1, 1],
    [0.98, 1.02],
  )

  // Head look-up when new lyric line
  const headTilt = hasNewLine
    ? interpolate(frame % 30, [0, 15, 30], [0, -12, 0])
    : interpolate(Math.sin((frame / 120) * Math.PI), [-1, 1], [-3, 3])

  // Subtle arm sway
  const armSway = interpolate(
    Math.sin((frame / 80) * Math.PI * 2),
    [-1, 1],
    [-4, 4],
  )

  // Rain particles (20 drops)
  const rainDrops = Array.from({ length: 20 }, (_, i) => {
    const offset = (i * 53) % 100 // pseudo-random horizontal spread
    const speed = 2 + (i % 3)
    const y = ((frame * speed + i * 47) % (height + 20)) - 20
    const x = (offset / 100) * width
    return { x, y, length: 8 + (i % 8), opacity: 0.15 + (i % 5) * 0.05 }
  })

  // Stickman sits at bottom-left, scale to canvas
  const scale = width / 1080
  const sx = 80 * scale
  const sy = height - 160 * scale
  const s = 60 * scale // unit size

  return (
    <svg
      style={{ position: "absolute", inset: 0 }}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {/* Rain */}
      {rainDrops.map((drop, i) => (
        <line
          key={i}
          x1={drop.x}
          y1={drop.y}
          x2={drop.x - 3}
          y2={drop.y + drop.length}
          stroke="#6060a0"
          strokeWidth={1}
          opacity={drop.opacity}
        />
      ))}

      {/* Stickman group */}
      <g
        transform={`translate(${sx}, ${sy}) scale(${breathe})`}
        style={{ transformOrigin: `${sx}px ${sy}px` }}
      >
        {/* Head with tilt */}
        <g transform={`rotate(${headTilt}, 0, -${s * 1.4})`}>
          <circle
            cx={0}
            cy={-s * 1.4}
            r={s * 0.28}
            fill="none"
            stroke="#c8c0e8"
            strokeWidth={2 * scale}
          />
          {/* Eyes */}
          <circle cx={-s * 0.08} cy={-s * 1.47} r={1.5 * scale} fill="#c8c0e8" />
          <circle cx={s * 0.08} cy={-s * 1.47} r={1.5 * scale} fill="#c8c0e8" />
        </g>

        {/* Body */}
        <line
          x1={0}
          y1={-s * 1.12}
          x2={0}
          y2={-s * 0.3}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />

        {/* Left arm */}
        <line
          x1={0}
          y1={-s * 0.85}
          x2={-s * 0.5}
          y2={-s * 0.5 + armSway}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />

        {/* Right arm */}
        <line
          x1={0}
          y1={-s * 0.85}
          x2={s * 0.5}
          y2={-s * 0.5 - armSway}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />

        {/* Left leg (sitting — knee up) */}
        <line
          x1={0}
          y1={-s * 0.3}
          x2={-s * 0.45}
          y2={0}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />
        <line
          x1={-s * 0.45}
          y1={0}
          x2={-s * 0.2}
          y2={-s * 0.5}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />

        {/* Right leg (sitting — knee up) */}
        <line
          x1={0}
          y1={-s * 0.3}
          x2={s * 0.45}
          y2={0}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />
        <line
          x1={s * 0.45}
          y1={0}
          x2={s * 0.2}
          y2={-s * 0.5}
          stroke="#c8c0e8"
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}

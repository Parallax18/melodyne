import type { TemplateId } from "@/lib/types"

interface BackgroundLayerProps {
  template: TemplateId
  templateConfig: Record<string, unknown>
  width: number
  height: number
}

export function BackgroundLayer({
  template,
  templateConfig,
  width,
  height,
}: BackgroundLayerProps) {
  const baseStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width,
    height,
  }

  switch (template) {
    case "solid-dark":
      return <div style={{ ...baseStyle, background: "#0a0a0a" }} />

    case "solid-color":
      return (
        <div
          style={{
            ...baseStyle,
            background: (templateConfig.bgColor as string) ?? "#1a3a5c",
          }}
        />
      )

    case "gradient": {
      const from = (templateConfig.gradFrom as string) ?? "#1a0a2e"
      const to = (templateConfig.gradTo as string) ?? "#0d1f4a"
      return (
        <div
          style={{
            ...baseStyle,
            background: `linear-gradient(135deg, ${from}, ${to})`,
          }}
        />
      )
    }

    case "image-bg": {
      const imageUrl = templateConfig.imageUrl as string | undefined
      return (
        <div style={{ ...baseStyle, position: "relative", overflow: "hidden" }}>
          {imageUrl ? (
            <>
              <img
                src={imageUrl}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
                alt=""
              />
              {/* Dark overlay */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.7))",
                }}
              />
            </>
          ) : (
            <div style={{ ...baseStyle, background: "#111" }} />
          )}
        </div>
      )
    }

    case "stickman-melancholy":
      return (
        <div
          style={{
            ...baseStyle,
            background: "#0d0d1a",
          }}
        />
      )

    default:
      return <div style={{ ...baseStyle, background: "#0a0a0a" }} />
  }
}

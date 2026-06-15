import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"

const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const rgb = (c, a = 1) => `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`

const lighten = (c, amount = 0.2) => ({
  r: clamp(Math.round(c.r + (255 - c.r) * amount), 0, 255),
  g: clamp(Math.round(c.g + (255 - c.g) * amount), 0, 255),
  b: clamp(Math.round(c.b + (255 - c.b) * amount), 0, 255),
})

const darken = (c, amount = 0.2) => ({
  r: clamp(Math.round(c.r * (1 - amount)), 0, 255),
  g: clamp(Math.round(c.g * (1 - amount)), 0, 255),
  b: clamp(Math.round(c.b * (1 - amount)), 0, 255),
})

const hashString = (str) => {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
    hash |= 0
  }
  return Math.abs(hash)
}

const colorFromArtwork = (artwork) => {
  if (!artwork) return { r: 56, g: 74, b: 64 }
  const palettes = [
    { r: 158, g: 64,  b: 64  },
    { r: 201, g: 116, b: 44  },
    { r: 174, g: 145, b: 46  },
    { r: 74,  g: 132, b: 84  },
    { r: 61,  g: 108, b: 156 },
    { r: 97,  g: 78,  b: 155 },
    { r: 133, g: 66,  b: 114 },
    { r: 96,  g: 96,  b: 96  },
  ]
  return palettes[hashString(artwork) % palettes.length]
}

export default function App() {
  const [output, setOutput] = useState(null)

  const fetchSpotify = async () => {
    try {
      const result = await invoke("get_spotify")
      setOutput(result)
    } catch (e) {
      setOutput("SPOTIFY_CLOSED")
    }
  }

  const playPause = async (e) => {
    e.stopPropagation()
    await invoke("spotify_playpause")
  }

  useEffect(() => {
    fetchSpotify()
    const interval = setInterval(fetchSpotify, 1000)
    return () => clearInterval(interval)
  }, [])

  if (!output || output.includes("SPOTIFY_CLOSED") || output.includes("NOT_PLAYING")) {
    return (
      <div style={widgetStyle} data-tauri-drag-region>
        <style>{globalStyles}</style>
        <div style={pillStyle} data-tauri-drag-region>
          <div style={placeholderArtStyle} data-tauri-drag-region />
          <div style={trackNameStyle} data-tauri-drag-region>Not playing</div>
        </div>
      </div>
    )
  }

  const parts       = output.trim().split("||")
  const track       = parts[1] || ""
  const artwork     = parts[2] || ""
  const state       = parts[3] || ""
  const durationMs  = parseInt(parts[4] || "0", 10)
  const positionMs  = Math.floor((parseFloat(parts[5] || "0") || 0) * 1000)
  const isPlaying   = state === "playing"
  const progress    = durationMs > 0 ? Math.min((positionMs / durationMs) * 100, 100) : 0
  const progressEnd = durationMs > 0 ? Math.min(((positionMs + 1000) / durationMs) * 100, 100) : 0

  const dominant = colorFromArtwork(artwork)
  const deep     = darken(dominant, 0.82)
  const edge     = lighten(dominant, 0.2)
  const glow     = lighten(dominant, 0.06)
  const fill     = lighten(dominant, 0.08)

  const fillKeyframe = `
    @keyframes miniFill_${positionMs} {
      from { width: ${progress.toFixed(4)}%; }
      to   { width: ${progressEnd.toFixed(4)}%; }
    }
  `

  const pillDynStyle = {
    ...pillStyle,
    background: `linear-gradient(135deg, ${rgb(deep, 0.95)} 0%, rgba(10,11,14,0.92) 100%)`,
    border: `1px solid ${rgb(edge, 0.18)}`,
    boxShadow: `0 2px 10px rgba(0,0,0,0.3), 0 0 8px ${rgb(glow, 0.04)}`,
  }

  const fillDivStyle = {
    position: "absolute", top: 0, left: 0, height: "100%",
    borderRadius: "999px",
    background: `linear-gradient(90deg, ${rgb(fill, 0.32)} 0%, ${rgb(lighten(dominant, 0.2), 0.12)} 100%)`,
    animationName: `miniFill_${positionMs}`,
    animationDuration: "1s",
    animationTimingFunction: "linear",
    animationFillMode: "forwards",
    animationIterationCount: 1,
    pointerEvents: "none",
    zIndex: 0,
  }

  return (
    <div style={widgetStyle} data-tauri-drag-region>
      <style>{globalStyles + fillKeyframe}</style>
      <div style={pillDynStyle} data-tauri-drag-region>
        <div style={fillDivStyle} data-tauri-drag-region />
        <div data-tauri-drag-region style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: "8px", width: "100%" }}>
          {artwork
            ? <img src={artwork} style={artStyle} data-tauri-drag-region />
            : <div style={placeholderArtStyle} data-tauri-drag-region />
          }
          <div style={trackNameStyle} data-tauri-drag-region>{track}</div>
          <button style={playBtnStyle} onClick={playPause}>
            {isPlaying ? (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <rect x="5" y="3" width="4" height="18" rx="1"/>
                <rect x="15" y="3" width="4" height="18" rx="1"/>
              </svg>
            ) : (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <path d="M5 3l14 9-14 9V3z"/>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

const globalStyles = `
  button:hover { filter: brightness(1.2); transform: scale(1.05); }
  button { transition: filter 100ms ease, transform 100ms ease; }
`

const widgetStyle = {
  width: "180px",
  cursor: "grab",
  overflow: "hidden",
  userSelect: "none",
}

const pillStyle = {
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  padding: "4px 8px 4px 3px",
  borderRadius: "999px",
  background: "rgba(18,20,24,0.88)",
  border: "1px solid rgba(255,255,255,0.08)",
  backdropFilter: "blur(20px)",
  WebkitBackdropFilter: "blur(20px)",
  overflow: "hidden",
}

const artStyle = {
  width: "20px",
  height: "20px",
  borderRadius: "999px",
  objectFit: "cover",
  flexShrink: 0,
}

const placeholderArtStyle = {
  width: "24px",
  height: "20px",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.1)",
  flexShrink: 0,
}

const trackNameStyle = {
  flex: 1,
  fontSize: "12px",
  fontWeight: 600,
  color: "rgba(255,255,255,0.9)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  letterSpacing: "-0.01em",
}

const playBtnStyle = {
  width: "22px",
  height: "22px",
  borderRadius: "999px",
  border: "none",
  background: "rgba(255,255,255,0.15)",
  color: "white",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  flexShrink: 0,
  outline: "none",
  padding: 0,
}
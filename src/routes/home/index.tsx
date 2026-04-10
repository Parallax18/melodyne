import { useNavigate } from "react-router-dom"
import { motion } from "motion/react"

export default function HomePage() {
  const navigate = useNavigate()

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-6">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(232,184,75,0.07) 0%, transparent 70%)",
        }}
      />

      <motion.div
        className="relative z-10 flex flex-col items-center gap-8 text-center"
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Wordmark */}
        <motion.p
          className="text-xs font-medium tracking-[0.3em] text-amber uppercase"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          Melodyne
        </motion.p>

        {/* Hero heading */}
        <h1 className="font-heading max-w-2xl text-5xl leading-[1.1] font-semibold tracking-tight text-foreground md:text-7xl">
          Turn your words into{" "}
          <span className="text-amber">cinematic</span> lyric videos.
        </h1>

        <p className="max-w-md text-base text-muted-foreground">
          Upload audio, sync lyrics, pick a visual template — export a
          studio-quality video in minutes. No backend. All in your browser.
        </p>

        {/* CTA */}
        <motion.button
          onClick={() => navigate("/create")}
          className="group relative mt-2 overflow-hidden rounded-full bg-amber px-8 py-3.5 text-sm font-semibold text-background transition-all hover:brightness-110 active:scale-[0.98]"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          Start Creating
          <span className="ml-2 inline-block transition-transform group-hover:translate-x-1">
            →
          </span>
        </motion.button>
      </motion.div>

      {/* Feature pills */}
      <motion.div
        className="absolute bottom-12 flex flex-wrap justify-center gap-3"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.6 }}
      >
        {[
          "Upload audio",
          "Sync lyrics visually",
          "5 templates",
          "Export MP4",
        ].map((feat) => (
          <span
            key={feat}
            className="rounded-full border border-border bg-surface-1 px-4 py-1.5 text-xs text-muted-foreground"
          >
            {feat}
          </span>
        ))}
      </motion.div>
    </div>
  )
}

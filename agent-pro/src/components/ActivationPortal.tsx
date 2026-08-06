'use client'
import { useRef, useState, useCallback } from 'react'
import { motion, useSpring, useTransform } from 'framer-motion'

interface Props {
  onActivate: () => void
  phase: string
}

export default function ActivationPortal({ onActivate, phase }: Props) {
  const [dragging, setDragging] = useState(false)
  const [activated, setActivated] = useState(false)
  const constraintsRef = useRef<HTMLDivElement>(null)

  const dragX = useSpring(0, { stiffness: 200, damping: 30 })
  const dragY = useSpring(0, { stiffness: 200, damping: 30 })

  const ringScale = useTransform(
    dragY,
    [-80, 0, 80],
    [1.15, 1, 1.15]
  )

  const handleDragEnd = useCallback(
    (_: unknown, info: { offset: { x: number; y: number } }) => {
      setDragging(false)
      const dist = Math.sqrt(info.offset.x ** 2 + info.offset.y ** 2)
      if (dist > 60 && !activated) {
        setActivated(true)
        setTimeout(onActivate, 400)
      }
    },
    [activated, onActivate]
  )

  if (phase === 'interface') return null

  return (
    <div
      ref={constraintsRef}
      className="absolute inset-0 flex items-center justify-center pointer-events-none"
      style={{ zIndex: 10 }}
    >
      {/* Thread line from bottom-left to portal — uses viewBox so coords are stable */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 1280 800"
        preserveAspectRatio="none"
        style={{ zIndex: 9 }}
      >
        <defs>
          <linearGradient id="threadGrad" x1="0" y1="1" x2="1" y2="0" gradientUnits="objectBoundingBox">
            <stop offset="0%" stopColor="#5BC0FF" stopOpacity="0" />
            <stop offset="50%" stopColor="#5BC0FF" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#5BC0FF" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 60 780 Q 300 580 640 400"
          stroke="url(#threadGrad)"
          strokeWidth="1.5"
          fill="none"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'darkness' ? 0 : 0.6 }}
          transition={{ duration: 1.5, delay: 0.5 }}
        />
      </svg>

      {/* Portal circle */}
      <motion.div
        drag
        dragConstraints={{ left: -120, right: 120, top: -120, bottom: 120 }}
        dragElastic={0.3}
        onDragStart={() => setDragging(true)}
        onDragEnd={handleDragEnd}
        style={{ x: dragX, y: dragY, scale: ringScale, cursor: 'grab' }}
        className="pointer-events-auto relative flex items-center justify-center"
        whileDrag={{ cursor: 'grabbing' }}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{
          opacity: phase === 'darkness' ? 0 : activated ? 0 : 1,
          scale: phase === 'darkness' ? 0.8 : activated ? 1.3 : 1,
        }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Outer spinning ring */}
        <motion.div
          className="absolute w-48 h-48 rounded-full border border-[#5BC0FF]/30"
          animate={{ rotate: 360 }}
          transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          style={{
            background:
              'conic-gradient(from 0deg, transparent 60%, rgba(91,192,255,0.15) 80%, transparent 100%)',
          }}
        />

        {/* Main glowing ring */}
        <div
          className="w-44 h-44 rounded-full flex items-center justify-center"
          style={{
            border: '1.5px solid rgba(91,192,255,0.7)',
            boxShadow: dragging
              ? '0 0 60px rgba(91,192,255,0.5), 0 0 120px rgba(91,192,255,0.2), inset 0 0 40px rgba(91,192,255,0.1)'
              : '0 0 30px rgba(91,192,255,0.3), 0 0 60px rgba(91,192,255,0.1), inset 0 0 20px rgba(91,192,255,0.05)',
            background: 'rgba(5, 20, 40, 0.2)',
            backdropFilter: 'blur(8px)',
            transition: 'box-shadow 0.3s ease',
          }}
        >
          {/* Center dot */}
          <div
            className="absolute w-2 h-2 rounded-full bg-[#5BC0FF]"
            style={{ boxShadow: '0 0 12px #5BC0FF, 0 0 24px rgba(91,192,255,0.5)' }}
          />

          {/* Text */}
          <div className="flex flex-col items-center gap-1 select-none">
            <span
              className="text-[10px] font-medium tracking-[0.25em] text-[#5BC0FF]"
              style={{ textShadow: '0 0 10px rgba(91,192,255,0.8)' }}
            >
              DRAG TO
            </span>
            <span
              className="text-[10px] font-medium tracking-[0.25em] text-[#5BC0FF]"
              style={{ textShadow: '0 0 10px rgba(91,192,255,0.8)' }}
            >
              ACTIVATE
            </span>
          </div>
        </div>

        {/* Pulse rings */}
        {!dragging && !activated && (
          <>
            <motion.div
              className="absolute rounded-full border border-[#5BC0FF]/20"
              initial={{ width: 176, height: 176, opacity: 0.6 }}
              animate={{ width: 240, height: 240, opacity: 0 }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.div
              className="absolute rounded-full border border-[#5BC0FF]/15"
              initial={{ width: 176, height: 176, opacity: 0.5 }}
              animate={{ width: 280, height: 280, opacity: 0 }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut', delay: 0.8 }}
            />
          </>
        )}
      </motion.div>

      {/* Bottom hint text */}
      <motion.p
        className="absolute bottom-12 left-1/2 -translate-x-1/2 text-[10px] tracking-[0.3em] text-[#5BC0FF]/50 font-light"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'darkness' || activated ? 0 : 1 }}
        transition={{ duration: 1, delay: 1 }}
      >
        DRAG THE THREAD TO START
      </motion.p>
    </div>
  )
}

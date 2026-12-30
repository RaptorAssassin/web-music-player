'use client'

import { useEffect, useRef, useState } from 'react'
import { Volume1Icon, Volume2Icon, VolumeXIcon } from 'lucide-react'
import { useAppStore } from '@/lib/app-store'
import { Button } from './ui/button'
import { Slider } from './ui/slider'

export function VolumeControl() {
  const volume = useAppStore((state) => state.volume)
  const setVolume = useAppStore((state) => state.setVolume)
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const percent = Math.round(volume * 100)
  const VolumeIcon =
    volume === 0 ? VolumeXIcon : volume < 0.5 ? Volume1Icon : Volume2Icon

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div ref={containerRef} className="relative flex flex-col items-center">
      <Button
        variant="ghost"
        aria-label={`Volume ${percent}%`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <VolumeIcon size={25} />
      </Button>
      {isOpen && (
        <div className="bg-popover ring-foreground/10 absolute top-full right-0 z-50 mt-1 flex flex-col items-center gap-2 rounded-2xl p-3 shadow-lg ring-1">
          <span className="text-muted-foreground text-xs tabular-nums">
            {percent}%
          </span>
          <Slider
            className="h-24"
            orientation="vertical"
            min={0}
            max={1}
            step={0.01}
            value={[volume]}
            aria-label="Volume"
            onValueChange={(value) => {
              setVolume(typeof value === 'number' ? value : (value[0] ?? 0))
            }}
          />
        </div>
      )}
    </div>
  )
}

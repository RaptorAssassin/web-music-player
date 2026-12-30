import { useAppStore } from '@/lib/app-store'
import { SONGS, type Song } from '@/lib/songs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from './ui/button'
import { GripVerticalIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

const QUEUE_SIZE = 10
const MIN_QUEUE_SIZE = 5

function shuffleSongs(): Song[] {
  const songs = [...SONGS]
  for (let i = songs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[songs[i], songs[j]] = [songs[j], songs[i]]
  }
  return songs
}

function mixedSongs(count: number): Song[] {
  const mixed: Song[] = []
  while (mixed.length < count) {
    const cycle = shuffleSongs()
    if (
      mixed.length > 0 &&
      cycle[0]?.cdnUrl === mixed[mixed.length - 1]?.cdnUrl
    ) {
      const first = cycle.shift()
      if (first) cycle.push(first)
    }
    mixed.push(...cycle)
  }
  return mixed.slice(0, count)
}

function reorderSong(from: number, to: number) {
  if (from === to) return
  const { queue: current, setQueue } = useAppStore.getState()
  const existing = Array.isArray(current) ? [...current] : []
  if (
    from < 0 ||
    to < 0 ||
    from >= existing.length ||
    to >= existing.length
  ) {
    return
  }
  const [moved] = existing.splice(from, 1)
  if (!moved) return
  existing.splice(to, 0, moved)
  setQueue(existing)
}

type RowRect = { top: number; height: number; bottom: number }

type DragState = {
  from: number
  to: number
  offset: number
  rects: RowRect[]
  pitch: number
  pointerId: number
  startY: number
  minOffset: number
  maxOffset: number
}

function getTargetIndex(
  drag: Pick<DragState, 'from' | 'rects'>,
  offset: number
) {
  const { from, rects } = drag
  const origin = rects[from]
  const center = origin.top + origin.height / 2 + offset
  let to = from
  if (offset > 0) {
    for (let i = from + 1; i < rects.length; i++) {
      const rect = rects[i]
      if (center > rect.top + rect.height / 2) to = i
    }
  } else if (offset < 0) {
    for (let i = from - 1; i >= 0; i--) {
      const rect = rects[i]
      if (center < rect.top + rect.height / 2) to = i
    }
  }
  return to
}

export function Queue() {
  const queue = useAppStore((state) => state.queue)
  const setQueue = useAppStore((state) => state.setQueue)
  const songs = useMemo(
    () => (Array.isArray(queue) ? queue : []),
    [queue]
  )
  const [drag, setDrag] = useState<DragState | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const focusIndexRef = useRef<number | null>(null)

  useEffect(() => {
    if (songs.length >= MIN_QUEUE_SIZE) return
    const { queue: current, setQueue } = useAppStore.getState()
    const existing = Array.isArray(current) ? current : []
    if (existing.length >= MIN_QUEUE_SIZE) return
    setQueue([...existing, ...mixedSongs(QUEUE_SIZE - existing.length)])
  }, [songs.length])

  useEffect(() => {
    const index = focusIndexRef.current
    if (index === null) return
    focusIndexRef.current = null
    document
      .querySelector<HTMLButtonElement>(`[data-queue-handle="${index}"]`)
      ?.focus()
  }, [songs])

  const updateDrag = (next: DragState | null) => {
    dragRef.current = next
    setDrag(next)
  }

  const endDrag = (commit: boolean) => {
    const current = dragRef.current
    if (!current) return
    updateDrag(null)
    if (commit && current.to !== current.from) {
      reorderSong(current.from, current.to)
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex h-full w-full scrollbar-none flex-col gap-1 overflow-y-auto',
        drag && 'select-none'
      )}
    >
      {songs.map((song, index) => {
        const isDragged = drag?.from === index
        let shift = 0
        if (drag && !isDragged) {
          if (drag.from < drag.to && index > drag.from && index <= drag.to) {
            shift = -drag.pitch
          } else if (
            drag.to < drag.from &&
            index >= drag.to &&
            index < drag.from
          ) {
            shift = drag.pitch
          }
        }
        return (
          <div
            key={`${song.cdnUrl}-${index}`}
            ref={(node) => {
              itemRefs.current[index] = node
            }}
            data-queue-item
            style={{
              transform: isDragged
                ? `translateY(${drag.offset}px)`
                : shift
                  ? `translateY(${shift}px)`
                  : undefined,
            }}
            className={cn(
              'relative flex min-w-0 items-center justify-between gap-2 rounded-md px-1 py-1.5 will-change-transform',
              !drag && 'transition-transform duration-200 ease-out',
              isDragged &&
                'bg-background z-10 cursor-grabbing shadow-lg ring-1 ring-black/10 dark:ring-white/15'
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <button
                type="button"
                data-queue-handle={index}
                aria-label={`Reorder ${song.name}`}
                title="Drag or use the arrow keys to reorder"
                onPointerDown={(event) => {
                  if (event.button !== 0 || songs.length < 2) return
                  const container = containerRef.current
                  const scrollTop = container?.scrollTop ?? 0
                  const rects = songs.map((_, i) => {
                    const rect = itemRefs.current[i]?.getBoundingClientRect()
                    return rect
                      ? {
                          top: rect.top + scrollTop,
                          height: rect.height,
                          bottom: rect.bottom + scrollTop,
                        }
                      : null
                  })
                  if (rects.some((rect) => rect === null)) return
                  const validRects = rects as RowRect[]
                  const origin = validRects[index]
                  const first = validRects[0]
                  const last = validRects[validRects.length - 1]
                  event.preventDefault()
                  try {
                    event.currentTarget.setPointerCapture(event.pointerId)
                  } catch {
                    // Synthetic or already-released pointers cannot be captured.
                  }
                  updateDrag({
                    from: index,
                    to: index,
                    offset: 0,
                    rects: validRects,
                    pitch:
                      validRects.length > 1
                        ? validRects[1].top - validRects[0].top
                        : origin.height,
                    pointerId: event.pointerId,
                    startY: event.clientY + scrollTop,
                    minOffset: first.top - origin.top,
                    maxOffset: last.bottom - origin.bottom,
                  })
                }}
                onPointerMove={(event) => {
                  const current = dragRef.current
                  if (!current || current.pointerId !== event.pointerId) return
                  const container = containerRef.current
                  if (container) {
                    const bounds = container.getBoundingClientRect()
                    const edge = 28
                    if (event.clientY < bounds.top + edge) {
                      container.scrollTop -= 14
                    } else if (event.clientY > bounds.bottom - edge) {
                      container.scrollTop += 14
                    }
                  }
                  const scrollTop = container?.scrollTop ?? 0
                  const offset = Math.min(
                    current.maxOffset,
                    Math.max(
                      current.minOffset,
                      event.clientY + scrollTop - current.startY
                    )
                  )
                  const to = getTargetIndex(current, offset)
                  if (offset === current.offset && to === current.to) return
                  updateDrag({ ...current, offset, to })
                }}
                onPointerUp={(event) => {
                  if (dragRef.current?.pointerId !== event.pointerId) return
                  endDrag(true)
                }}
                onPointerCancel={(event) => {
                  if (dragRef.current?.pointerId !== event.pointerId) return
                  endDrag(false)
                }}
                onLostPointerCapture={(event) => {
                  if (dragRef.current?.pointerId !== event.pointerId) return
                  endDrag(true)
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
                    return
                  event.preventDefault()
                  const to = index + (event.key === 'ArrowUp' ? -1 : 1)
                  if (to < 0 || to >= songs.length) return
                  focusIndexRef.current = to
                  reorderSong(index, to)
                }}
                className={cn(
                  'text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 shrink-0 cursor-grab touch-none rounded p-1 outline-none focus-visible:ring-2 active:cursor-grabbing',
                  isDragged && 'cursor-grabbing'
                )}
              >
                <GripVerticalIcon size={16} aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{song.name}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {song.artist}
                </p>
              </div>
            </div>
            <Button
              aria-label={`Remove ${song.name} from queue`}
              onClick={() =>
                setQueue([...songs.slice(0, index), ...songs.slice(index + 1)])
              }
            >
              <XIcon />
            </Button>
          </div>
        )
      })}
    </div>
  )
}

export function addSongToQueue() {
  const { queue, setQueue } = useAppStore.getState()
  const current = Array.isArray(queue) ? queue : []
  const lastUrl = current[current.length - 1]?.cdnUrl
  const pool = SONGS.filter((song) => song.cdnUrl !== lastUrl)
  const pick = pool[Math.floor(Math.random() * pool.length)]
  if (!pick) return
  setQueue([...current, pick])
}

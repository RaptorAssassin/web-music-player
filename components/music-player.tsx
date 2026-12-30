'use client'

import { useEffect, useRef, useState } from 'react'
import { MusicControls } from './music-controls'
import { Card } from './ui/card'
import { Queue } from './queue'
import { SongInfo } from './song-info'
import { useAppStore } from '@/lib/app-store'
import { Button } from './ui/button'
import { InfoIcon, ListMusicIcon } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog'
import { cn } from '@/lib/utils'
import { VolumeControl } from './volume-control'

export function MusicPlayer() {
  const setAudioPlayer = useAppStore((state) => state.setAudioPlayer)
  const audioPlayer = useRef<HTMLAudioElement | null>(null)

  const [isQueueVisible, setIsQueueVisible] = useState<boolean>(true)

  const currentSong = useAppStore((state) => state.currentSong)
  const volume = useAppStore((state) => state.volume)

  useEffect(() => {
    setAudioPlayer(audioPlayer)
  }, [audioPlayer, setAudioPlayer])

  useEffect(() => {
    const audio = audioPlayer.current
    if (!audio) return
    audio.volume = volume
  }, [audioPlayer, volume])

  useEffect(() => {
    const audio = audioPlayer.current
    if (!audio || !currentSong) return
    audio.src = currentSong.cdnUrl
    audio.load()
    if (useAppStore.getState().continuePlaying) {
      useAppStore.setState({ continuePlaying: false })
      audio.play().catch(() => {})
    }
  }, [audioPlayer, currentSong])

  return (
    <>
      <audio ref={audioPlayer} />
      <Card className="h-full max-h-120 min-h-97 min-w-120 p-5">
        <div className="flex h-full min-h-0 w-full flex-row">
          <div className="relative flex min-h-0 max-w-150 min-w-50 flex-1 flex-col">
            <div className="gap absolute top-1 right-1 z-50 flex flex-col">
              {currentSong?.credits && (
                <Dialog>
                  <DialogTrigger
                    render={
                      <Button variant="ghost" aria-label="Song credits">
                        <InfoIcon size={25} />
                      </Button>
                    }
                  />
                  <DialogContent>
                    <DialogTitle>Song Credits</DialogTitle>
                    <DialogDescription className="break-words whitespace-pre-line">
                      <CreditsText credits={currentSong.credits} />
                    </DialogDescription>
                  </DialogContent>
                </Dialog>
              )}
              <Button
                variant="ghost"
                aria-label="Toggle queue"
                aria-expanded={isQueueVisible}
                onClick={() => setIsQueueVisible(!isQueueVisible)}
              >
                <ListMusicIcon size={25} />
              </Button>
              <VolumeControl />
            </div>
            <div className="flex min-h-0 flex-1 flex-col">
              <SongInfo />
            </div>
            <div className="flex shrink-0 justify-center">
              <MusicControls key={currentSong?.cdnUrl} />
            </div>
          </div>
          <div
            className={cn(
              'flex h-full min-h-0 shrink-0 items-stretch overflow-hidden transition-all duration-300 ease-in-out',
              isQueueVisible ? 'ml-5 w-45.25 opacity-100' : 'ml-0 w-0 opacity-0'
            )}
          >
            <div className="bg-border w-px shrink-0" />
            <div className="ml-5 h-full w-40">
              <Queue />
            </div>
          </div>
        </div>
      </Card>
    </>
  )
}

function CreditsText({ credits }: { credits: string }) {
  return credits.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
    /^https?:\/\//.test(part) ? (
      <a key={index} href={part} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      <span key={index}>{part}</span>
    )
  )
}

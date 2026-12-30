import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { type Song, SONGS } from './songs'
import { RefObject } from 'react'

interface AppStore {
  // Song
  currentSong: Song | null
  setCurrentSong: (song: Song) => void
  queue: Song[]
  setQueue: (songs: Song[]) => void
  history: Song[]
  continuePlaying: boolean
  nextTrack: (continuePlaying?: boolean) => void
  previousTrack: (continuePlaying?: boolean) => void
  volume: number
  setVolume: (volume: number) => void

  // Audio player reference for controls
  audioPlayer: RefObject<HTMLAudioElement | null> | null
  setAudioPlayer: (audioPlayer: RefObject<HTMLAudioElement | null>) => void
}

type PersistedState = Pick<AppStore, 'queue' | 'history' | 'volume'>

function isSong(value: unknown): value is Song {
  if (typeof value !== 'object' || value === null) return false
  const song = value as Partial<Song>
  return (
    typeof song.name === 'string' &&
    typeof song.artist === 'string' &&
    typeof song.cdnUrl === 'string' &&
    Array.isArray(song.tags)
  )
}

function sanitizeSongs(value: unknown, fallback: Song[]): Song[] {
  if (!Array.isArray(value)) return fallback
  return value.filter(isSong)
}

function sanitizeVolume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : fallback
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      currentSong: SONGS[0],
      setCurrentSong: (song: Song) => set({ currentSong: song }),
      queue: [],
      setQueue: (songs: Song[]) => set({ queue: songs }),
      history: [],
      continuePlaying: false,
      nextTrack: (continuePlaying = false) =>
        set((s) => {
          const next = s.queue[0]
          if (!next) return {}
          return {
            currentSong: next,
            queue: s.queue.slice(1),
            history: s.currentSong
              ? [...s.history, s.currentSong].slice(-5)
              : s.history,
            continuePlaying,
          }
        }),
      previousTrack: (continuePlaying = false) =>
        set((s) => {
          const prev = s.history[s.history.length - 1]
          if (!prev || !s.currentSong) return {}
          return {
            currentSong: prev,
            history: s.history.slice(0, -1),
            queue: [s.currentSong, ...s.queue],
            continuePlaying,
          }
        }),
      volume: 0.5,
      setVolume: (volume: number) =>
        set({ volume: Math.min(1, Math.max(0, volume)) }),
      audioPlayer: null,
      setAudioPlayer: (audioPlayer: RefObject<HTMLAudioElement | null>) =>
        set({ audioPlayer }),
    }),
    {
      name: 'music-player',
      version: 2,
      migrate: (persistedState, version) => {
        if (version < 1) return { queue: [], history: [], volume: 0.5 }
        const state = (persistedState ?? {}) as Partial<PersistedState>
        return {
          queue: sanitizeSongs(state.queue, []),
          history: sanitizeSongs(state.history, []),
          volume: sanitizeVolume(state.volume, 0.5),
        }
      },
      merge: (persistedState, currentState) => {
        const state = (persistedState ?? {}) as Partial<PersistedState>
        return {
          ...currentState,
          queue: sanitizeSongs(state.queue, currentState.queue),
          history: sanitizeSongs(state.history, currentState.history),
          volume: sanitizeVolume(state.volume, currentState.volume),
        }
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        queue: s.queue,
        history: s.history,
        volume: s.volume,
      }),
    }
  )
)

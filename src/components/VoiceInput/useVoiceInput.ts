import { useCallback, useEffect, useRef, useState } from 'react'

/*
 * Speech to text with the browser's own SpeechRecognition (webkit prefix too).
 * Nothing is sent or searched automatically: the words land in the field, after
 * anything already typed, so they can be corrected first.
 */

type Alt = { transcript: string }
type Result = { isFinal: boolean; 0: Alt; length: number }
type ResultEvent = { resultIndex: number; results: { length: number; [i: number]: Result } }
type ErrorEvent = { error: string }
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: ResultEvent) => void) | null
  onerror: ((e: ErrorEvent) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type RecognitionCtor = new () => Recognition

const ctor = (): RecognitionCtor | null => {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const voiceSupported = () => ctor() !== null

export type VoiceState = 'ready' | 'listening' | 'finished' | 'error'

const NOTED = 'fabrifind.voice.noted'
export const PRIVACY_NOTE = 'Your browser turns speech into text and may use an online service.'
const SILENCE_MS = 2000
/** nothing at all said: give up after this */
const NOTHING_MS = 8000

const MESSAGES: Record<string, string> = {
  blocked: 'Microphone blocked. Allow it in your browser’s site settings, or type instead.',
  nothing: 'Nothing heard. Try again, or type instead.',
  offline: 'No internet, so speech can’t be turned into text. You can still type.',
  nomic: 'No microphone found. You can still type.',
  failed: 'Speech didn’t work this time. You can still type.',
}

const join = (before: string, spoken: string) => {
  const s = spoken.trim()
  if (!s) return before
  const b = before.replace(/\s+$/, '')
  return b ? `${b} ${s}` : s
}

const readNoted = () => {
  try {
    return localStorage.getItem(NOTED) === '1'
  } catch {
    return false
  }
}

/**
 * The mic's state and actions. `value`/`onChange` are the field's own text:
 * spoken words are added after it, live, and Escape puts the earlier text back.
 */
export function useVoiceInput({ value, onChange, field }: { value: string; onChange: (v: string) => void; field?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null> }) {
  const [supported] = useState(voiceSupported)
  const [state, setState] = useState<VoiceState>('ready')
  const [message, setMessage] = useState<string | null>(null)
  const [noted, setNoted] = useState(readNoted)
  const [asking, setAsking] = useState(false)

  const rec = useRef<Recognition | null>(null)
  const before = useRef('')
  const finals = useRef('')
  const emitted = useRef<string | null>(null)
  /** every text the mic put in the field this time, so typing can be told apart */
  const ours = useRef(new Set<string>())
  const heard = useRef(false)
  const cancelled = useRef(false)
  const failure = useRef<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef({ value, onChange })
  latest.current = { value, onChange }

  const clearTimer = () => window.clearTimeout(timer.current)
  const arm = (ms: number) => {
    clearTimer()
    timer.current = window.setTimeout(() => rec.current?.stop(), ms)
  }

  const emit = (v: string) => {
    emitted.current = v
    ours.current.add(v)
    latest.current.onChange(v)
  }

  const stop = useCallback(() => {
    clearTimer()
    rec.current?.stop()
  }, [])

  /** Escape: stop and put back what was there before. */
  const cancel = useCallback(() => {
    if (!rec.current) return
    cancelled.current = true
    clearTimer()
    rec.current.abort()
    emit(before.current)
  }, [])

  const begin = useCallback(() => {
    const Ctor = ctor()
    if (!Ctor) return
    setMessage(null)
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setState('error')
      setMessage(MESSAGES.offline)
      return
    }
    const r = new Ctor()
    r.lang = 'en-IN'
    r.continuous = true
    r.interimResults = true
    r.maxAlternatives = 1
    before.current = latest.current.value
    finals.current = ''
    heard.current = false
    cancelled.current = false
    failure.current = null
    emitted.current = null
    ours.current = new Set([before.current])

    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        const t = res[0]?.transcript ?? ''
        if (res.isFinal) finals.current = `${finals.current} ${t}`.replace(/\s+/g, ' ')
        else interim += t
      }
      const spoken = `${finals.current} ${interim}`.trim()
      if (spoken) heard.current = true
      emit(join(before.current, spoken))
      // about two seconds of quiet ends it
      arm(SILENCE_MS)
    }
    r.onerror = (e) => {
      if (e.error === 'aborted') return
      failure.current =
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'blocked'
          : e.error === 'no-speech'
            ? 'nothing'
            : e.error === 'network'
              ? 'offline'
              : e.error === 'audio-capture'
                ? 'nomic'
                : 'failed'
    }
    r.onend = () => {
      clearTimer()
      rec.current = null
      if (cancelled.current) {
        setState('ready')
        return
      }
      const f = failure.current ?? (heard.current ? null : 'nothing')
      if (f) {
        setState('error')
        setMessage(MESSAGES[f])
        // keep whatever was heard before it failed
        if (!heard.current) emit(before.current)
        return
      }
      // the final words, tidied, stay in the field to be checked
      if (finals.current.trim()) emit(join(before.current, finals.current))
      setState('finished')
      const el = field?.current
      if (el) {
        el.focus({ preventScroll: true })
        const end = el.value.length
        el.setSelectionRange?.(end, end)
      }
    }

    rec.current = r
    try {
      r.start()
      setState('listening')
      arm(NOTHING_MS)
    } catch {
      rec.current = null
      setState('error')
      setMessage(MESSAGES.failed)
    }
  }, [field])

  /** The mic button: the first time, the privacy note comes first. */
  const toggle = useCallback(() => {
    if (rec.current) return stop()
    if (!noted) {
      setAsking((a) => !a)
      return
    }
    begin()
  }, [noted, begin, stop])

  const accept = useCallback(() => {
    try {
      localStorage.setItem(NOTED, '1')
    } catch {
      /* private window: ask again next time */
    }
    setNoted(true)
    setAsking(false)
    begin()
  }, [begin])

  // typing while listening wins: stop, and keep what was typed
  useEffect(() => {
    if (state !== 'listening') return
    if (!ours.current.has(value)) {
      cancelled.current = true
      clearTimer()
      rec.current?.abort()
      emitted.current = null
    }
  }, [value, state])

  // Escape while listening puts the earlier text back
  useEffect(() => {
    if (state !== 'listening') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [state, cancel])

  // "finished" and messages fade back to ready
  useEffect(() => {
    if (state !== 'finished' && state !== 'error') return
    const t = window.setTimeout(
      () => {
        setState('ready')
        setMessage(null)
      },
      state === 'finished' ? 2500 : 6000,
    )
    return () => window.clearTimeout(t)
  }, [state])

  useEffect(
    () => () => {
      clearTimer()
      rec.current?.abort()
    },
    [],
  )

  return { supported, state, message, asking, toggle, accept, dismissNote: () => setAsking(false), cancel }
}

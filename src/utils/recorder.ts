/** Records the player's voice. The microphone is released as soon as the recording ends. */
export const MAX_RECORDING_SECONDS = 60

/** Safari records mp4, the others webm. */
const TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg']

export const canRecord = () => !!navigator.mediaDevices && 'MediaRecorder' in window

export interface Recording {
  stop: () => void
  /** Ends it without delivering anything. */
  cancel: () => void
}

/** Asks for the microphone, and rejects if the player or the browser refuses. */
export async function record(onDone: (audio: Blob) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const release = () => stream.getTracks().forEach((track) => track.stop())
  try {
    const recorder = new MediaRecorder(stream, {
      mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
      audioBitsPerSecond: 32_000,
    })
    const parts: Blob[] = []
    let cancelled = false
    const stop = () => recorder.state !== 'inactive' && recorder.stop()
    const limit = setTimeout(stop, MAX_RECORDING_SECONDS * 1000)
    recorder.ondataavailable = (e) => parts.push(e.data)
    // Also runs when the microphone is unplugged.
    recorder.onstop = () => {
      clearTimeout(limit)
      release()
      if (!cancelled) onDone(new Blob(parts, { type: recorder.mimeType }))
    }
    recorder.start()
    return {
      stop,
      cancel: () => {
        cancelled = true
        stop()
      },
    }
  } catch (error) {
    release()
    throw error
  }
}

/**
 * Zero-dependency Web Speech API helper for "Listen in Hindi" on bookings & bills.
 */
export function speakHindi(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false
  }
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'hi-IN'
    utter.rate = 0.92
    utter.pitch = 1
    const voices = window.speechSynthesis.getVoices()
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'))
    if (hiVoice) utter.voice = hiVoice
    window.speechSynthesis.speak(utter)
    return true
  } catch {
    return false
  }
}

export function stopHindiSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // ignore
  }
}

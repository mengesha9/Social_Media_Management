declare module "typewriter-effect/dist/core" {
  class Typewriter {
    constructor(element: HTMLElement | string, options?: TypewriterOptions)
    typeString(string: string): Typewriter
    deleteAll(speed?: number): Typewriter
    deleteChars(count: number): Typewriter
    pauseFor(milliseconds: number): Typewriter
    callFunction(
      callback: () => void,
      thisArg?: Record<string, unknown>
    ): Typewriter
    start(): Typewriter
    stop(): Typewriter
  }

  interface TypewriterOptions {
    loop?: boolean
    delay?: number
    wrapperClassName?: string
    cursorClassName?: string
    [key: string]: unknown
  }

  export default Typewriter
}

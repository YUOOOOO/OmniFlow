declare module 'marked' {
  export interface MarkedOptions {
    breaks?: boolean
    gfm?: boolean
    [key: string]: any
  }

  export function parse(src: string, options?: MarkedOptions): string | Promise<string>
  export function setOptions(options: MarkedOptions): void
  export const marked: {
    parse: typeof parse
    setOptions: typeof setOptions
  }
}

declare module 'dompurify' {
  export interface Config {
    ALLOWED_TAGS?: string[]
    ALLOWED_ATTR?: string[]
    [key: string]: any
  }

  export function sanitize(dirty: string, config?: Config): string

  const DOMPurify: {
    sanitize: typeof sanitize
  }

  export default DOMPurify
}

declare module 'nanoid' {
  export function nanoid(size?: number): string
}

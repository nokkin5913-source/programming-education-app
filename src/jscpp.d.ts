declare module 'JSCPP' {
  interface JSCPPConfig {
    debug?: boolean
    stdio?: {
      write?: (value: string) => void
    }
  }

  const JSCPP: {
    run(code: string, input: string, config?: JSCPPConfig): unknown
  }

  export default JSCPP
}

const fs = require('fs')
const path = require('path')
const ts = require('typescript')

function load() {
  const src = fs.readFileSync(path.join(__dirname, '../services/telnyx.ts'), 'utf8')
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const m = { exports: {} }
  new Function('module', 'exports', 'process', 'fetch', 'AbortSignal', out)(m, m.exports, process, (...a) => global.fetch(...a), AbortSignal)
  return m.exports
}

describe('telnyx service', () => {
  const realFetch = global.fetch
  afterEach(() => {
    global.fetch = realFetch
    delete process.env.TELNYX_API_KEY
  })

  test('throws when API key is missing', async () => {
    const { listAssistants } = load()
    await expect(listAssistants()).rejects.toThrow('TELNYX_API_KEY')
  })

  test('sends bearer auth and assistant chat payload', async () => {
    process.env.TELNYX_API_KEY = 'KEY_test'
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: 'hi' }) })
    const { chatWithAssistant } = load()
    await chatWithAssistant({ assistantId: 'a/1', conversationId: 'c1', content: 'hello' })
    const [url, opts] = global.fetch.mock.calls[0]
    expect(url).toBe('https://api.telnyx.com/v2/ai/assistants/a%2F1/chat')
    expect(opts.headers.Authorization).toBe('Bearer KEY_test')
    expect(JSON.parse(opts.body)).toEqual({ content: 'hello', conversation_id: 'c1', stream: false })
  })

  test('maps upstream errors to TelnyxError', async () => {
    process.env.TELNYX_API_KEY = 'KEY_test'
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({ errors: [{ title: 'Authentication failed' }] }),
    })
    const { listAssistants } = load()
    await expect(listAssistants()).rejects.toMatchObject({ name: 'TelnyxError', statusCode: 401, message: 'Authentication failed' })
  })

  test.each(['timeout', 'caller'])('aborts on %s with a caller signal', async (source) => {
    process.env.TELNYX_API_KEY = 'KEY_test'
    const caller = new AbortController()
    const timeout = new AbortController()
    const timeoutSpy = jest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal)
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    try {
      const { telnyxRequest } = load()
      await telnyxRequest('/assistants', { signal: caller.signal })
      const requestSignal = global.fetch.mock.calls[0][1].signal
      const reason = new Error(`${source} aborted`)
      ;(source === 'timeout' ? timeout : caller).abort(reason)
      expect(requestSignal.aborted).toBe(true)
      expect(requestSignal.reason).toBe(reason)
    } finally {
      timeoutSpy.mockRestore()
    }
  })
})

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Script } from 'node:vm'
import ts from 'typescript'
import { parse } from 'yaml'

const root = fileURLToPath(new URL('..', import.meta.url))
const skillsRoot = resolve(root, 'skills')

function findSkills(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = resolve(dir, entry.name)
    if (entry.name.startsWith('.') || entry.name === 'node_modules') return []
    return entry.isDirectory() ? findSkills(path) : entry.name === 'SKILL.md' ? [path] : []
  })
}

const files = findSkills(root).sort()
assert(files.length > 0, 'No skills found')
const names = new Set()
const scratch = mkdtempSync(resolve(root, '.skill-check-'))
const snippets = []
try {
  for (const file of files) {
    const markdown = readFileSync(file, 'utf8')
    const frontmatter = /^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]+)$/.exec(markdown)
    assert(frontmatter, file + ': missing YAML frontmatter or Markdown body')
    const { name, description } = parse(frontmatter[1]) ?? {}
    assert(typeof name === 'string' && name.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name), file + ': invalid name')
    assert.equal(file, resolve(skillsRoot, name, 'SKILL.md'), file + ': name must match the skill directory')
    assert(typeof description === 'string' && description.trim().length > 0 && description.length <= 1024, file + ': invalid description')
    assert(!names.has(name), file + ': duplicate name')
    assert(!markdown.includes('\u2014'), file + ': use punctuation other than an em dash')
    names.add(name)

    for (const [index, [, language, code]] of [...markdown.matchAll(/^\x60{3}(\w+)\r?\n([\s\S]+?)^\x60{3}$/gm)].entries()) {
      const label = name + '-' + (index + 1)
      if (language === 'ts') {
        const path = resolve(scratch, label + '.ts')
        writeFileSync(path, code)
        snippets.push({ name, path, code })
      } else if (language === 'sh') {
        const result = spawnSync('sh', ['-n'], { input: code, encoding: 'utf8' })
        assert.equal(result.status, 0, label + ': ' + (result.error ?? result.stderr))
      } else if (language === 'json') {
        JSON.parse(code)
      } else if (language === 'js') {
        new Script(code, { filename: label })
      } else {
        assert.fail(label + ': unsupported snippet language ' + language)
      }
    }
  }
  assert(!readFileSync(resolve(root, 'README.md'), 'utf8').includes('\u2014'), 'README.md: use punctuation other than an em dash')
  assert(snippets.length > 0, 'No TypeScript snippets found')

  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
  }
  const program = ts.createProgram(snippets.map(({ path }) => path), options)
  const errors = ts.getPreEmitDiagnostics(program)
  assert.equal(errors.length, 0, ts.formatDiagnosticsWithColorAndContext(errors, {
    getCurrentDirectory: () => root,
    getCanonicalFileName: file => file,
    getNewLine: () => '\n',
  }))

  const harness = snippets.find(({ name }) => name === 'keiki-external-harness')
  assert(harness, 'Missing external harness example')
  const modulePath = resolve(scratch, 'harness.mjs')
  writeFileSync(modulePath, ts.transpileModule(harness.code, {
    compilerOptions: { target: options.target, module: ts.ModuleKind.ESNext },
  }).outputText)
  const { receiveTurn, acknowledgeTestMessage } = await import(pathToFileURL(modulePath))
  await checkHarness(receiveTurn, acknowledgeTestMessage)
  console.log('Validated ' + names.size + ' skills and typechecked ' + snippets.length + ' TypeScript examples.')
  console.log('External harness example: verified dispatch, rejection, reply and completion with local fixtures.')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

async function checkHarness(receiveTurn, acknowledgeTestMessage) {
  const turn = {
    type: 'keiki.turn',
    version: 1,
    turnId: 'test-turn',
    agentId: 'test-agent',
    conversationId: 'test-conversation',
    heldBack: false,
    silent: false,
    quietLoop: false,
    channel: { channel: 'imessage' },
    messages: [{ text: 'Hello' }],
    history: [],
    context: {},
    instructions: '',
    deadline: new Date(Date.now() + 60_000).toISOString(),
    keiki: {
      apiBase: 'https://keiki.test/api/v1',
      turnUrl: 'https://keiki.test/api/v1/turns/test-turn',
      mcpUrl: 'https://keiki.test/api/v1/harness/mcp',
    },
  }
  const jobs = []
  const enqueue = async job => { jobs.push(job) }
  const body = JSON.stringify(turn)
  const request = () => new Request('https://app.test/keiki/turn', { method: 'POST', body })
  const secret = 'local-test-signing-secret'
  const previousSecret = process.env.KEIKI_SIGNING_SECRET
  const previousFetch = globalThis.fetch
  process.env.KEIKI_SIGNING_SECRET = secret
  try {
    const unsigned = await receiveTurn(request(), turn.agentId, enqueue)
    assert.equal(unsigned.status, 401)
    assert.equal(jobs.length, 0)

    function signed() {
      const signedRequest = request()
      const timestamp = Math.floor(Date.now() / 1000)
      const mac = createHmac('sha256', secret).update(timestamp + '.' + body).digest('hex')
      signedRequest.headers.set('Keiki-Signature', 't=' + timestamp + ',v1=' + mac)
      signedRequest.headers.set('Keiki-Turn-Id', turn.turnId)
      signedRequest.headers.set('Keiki-Turn-Token', 'ht_local-fixture')
      return signedRequest
    }

    assert.equal((await receiveTurn(signed(), 'wrong-agent', enqueue)).status, 403)
    assert.equal(jobs.length, 0)
    assert.equal((await receiveTurn(signed(), turn.agentId, enqueue)).status, 202)
    assert.equal(jobs.length, 1)

    const calls = []
    globalThis.fetch = async (url, init) => {
      assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer ht_local-fixture')
      calls.push({ url, body: JSON.parse(init.body) })
      return Response.json({})
    }
    await acknowledgeTestMessage(jobs[0])
    assert.deepEqual(calls, [
      {
        url: turn.keiki.turnUrl + '/messages',
        body: { text: 'Thanks, your test message reached the agent.', idempotencyKey: 'test-ack-test-turn' },
      },
      { url: turn.keiki.turnUrl + '/complete', body: { status: 'completed' } },
    ])
  } finally {
    globalThis.fetch = previousFetch
    if (previousSecret === undefined) delete process.env.KEIKI_SIGNING_SECRET
    else process.env.KEIKI_SIGNING_SECRET = previousSecret
  }
}

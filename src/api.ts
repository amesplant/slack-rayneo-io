import { fetch, storage } from 'rapp'
import { BACKEND } from './config'

// Shape returned by GET /api/slack/inbox on the companion server
// (see ~/workspace/slack-glasses-webapp/server.js).
export interface SlackMessage {
  id: string
  kind: 'mention' | 'dm'
  channel: string
  author: string
  text: string
  time: string
  channelId?: string
  ts?: string
  unread?: boolean
}

interface InboxResponse {
  live: boolean
  messages: SlackMessage[]
  error?: string
}

const KEY_STORAGE = 'replyKey'

export async function getReplyKey(): Promise<string> {
  const saved = await storage.get(KEY_STORAGE)
  return typeof saved === 'string' ? saved : ''
}

export async function setReplyKey(key: string): Promise<void> {
  await storage.set(KEY_STORAGE, key.trim())
}

export async function fetchInbox(): Promise<InboxResponse> {
  const res = await fetch(`${BACKEND}/api/slack/inbox`, {
    headers: { accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`inbox HTTP ${res.status}`)
  return JSON.parse(await res.text()) as InboxResponse
}

async function post(path: string, body: Record<string, unknown>): Promise<void> {
  const key = await getReplyKey()
  const res = await fetch(`${BACKEND}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, key }),
  })
  const data = JSON.parse((await res.text().catch(() => '{}')) || '{}') as { ok?: boolean; error?: string }
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `HTTP ${res.status}`)
  }
}

export function replyTo(msg: SlackMessage, text: string): Promise<void> {
  if (!msg.channelId) return Promise.reject(new Error('no channel id'))
  return post('/api/slack/reply', { channel: msg.channelId, text })
}

export function markRead(msg: SlackMessage): Promise<void> {
  if (!msg.channelId || !msg.ts) return Promise.reject(new Error('no channel/ts'))
  return post('/api/slack/mark-read', { channel: msg.channelId, ts: msg.ts })
}

export function dismiss(msg: SlackMessage): Promise<void> {
  return post('/api/slack/dismiss', { ids: [msg.id] })
}

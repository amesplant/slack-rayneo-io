import {
  Button, Column, LazyColumn, Navigation, Row, Scroll, Space, Text, Toast,
  UIScene, navigationController, speechRecognition, state,
  type Size, type UI,
} from 'rapp'
import {
  dismiss, fetchInbox, getReplyKey, markRead, replyTo, type SlackMessage,
} from './api'

const colors = {
  background: 0x000000, surface: 0x10231e, text: 0xf4fff9,
  muted: 0xa8c8ba, accent: 0x9de9c6,
}

type ReplyMode = 'view' | 'listening' | 'confirm'

export class SlackScene extends UIScene {
  private readonly width = state(540)
  private readonly height = state(220)
  private readonly messages = state<SlackMessage>([])
  private readonly status = state('Loading Slack…')
  private readonly detailTitle = state('')
  private readonly detailBody = state('')
  private readonly replyLabel = state('Reply')
  private readonly navigation = navigationController({ initialRoute: 'list' })
  private selected: SlackMessage | undefined
  private mode: ReplyMode = 'view'
  private speechSessionId: string | undefined
  private transcript = ''
  private refreshTimer: ReturnType<typeof setInterval> | undefined

  protected override onCreate(): void {
    void this.refresh()
    // Server caches the inbox 45s; poll a little slower than that.
    this.refreshTimer = setInterval(() => void this.refresh(), 60000)
    this.container.registerSceneCleanup(() => {
      if (this.refreshTimer) clearInterval(this.refreshTimer)
    })
  }

  protected override onResize(size: Size): void {
    super.onResize(size)
    this.width.set(size.width)
    this.height.set(size.height)
  }

  private async refresh(): Promise<void> {
    try {
      const inbox = await fetchInbox()
      if (inbox.error) {
        this.status.set(`Slack error: ${inbox.error}`)
        return
      }
      this.messages.set(inbox.messages)
      this.status.set(
        inbox.messages.length === 0
          ? 'Slack · all caught up'
          : `Slack · ${inbox.messages.length} message${inbox.messages.length === 1 ? '' : 's'}${inbox.live ? '' : ' (demo)'}`,
      )
    } catch (err) {
      // Render free tier spins down; first request can take 30-60s.
      this.status.set(`Can't reach server — retrying… (${err instanceof Error ? err.message : 'error'})`)
    }
  }

  private open(msg: SlackMessage): void {
    this.selected = msg
    this.mode = 'view'
    this.transcript = ''
    this.replyLabel.set('Reply')
    this.detailTitle.set(`${msg.author} · ${msg.channel} · ${msg.time}`)
    this.detailBody.set(msg.text)
    this.navigation.push('detail')
  }

  private async onReplyButton(): Promise<void> {
    const msg = this.selected
    if (!msg) return
    if (this.mode === 'view') {
      if (!(await getReplyKey())) {
        Toast.show('Set the reply key in the phone app first')
        return
      }
      try {
        const caps = await speechRecognition.capabilities()
        if (!caps.available) {
          Toast.show('Speech recognition unavailable')
          return
        }
        const source = caps.sources.includes('glasses') ? 'glasses' : 'default'
        const session = await speechRecognition.start({ source, language: 'en-US' })
        this.speechSessionId = session.sessionId
        this.mode = 'listening'
        this.replyLabel.set('Done')
        this.detailBody.set('Listening… speak your reply, then choose Done.')
      } catch (err) {
        Toast.show(`Mic error: ${err instanceof Error ? err.message : 'unknown'}`)
      }
      return
    }
    if (this.mode === 'listening') {
      try {
        const final = await speechRecognition.finish(this.speechSessionId ?? '')
        this.transcript = (final.text ?? '').trim()
      } catch {
        this.transcript = ''
      }
      this.speechSessionId = undefined
      if (!this.transcript) {
        this.mode = 'view'
        this.replyLabel.set('Reply')
        this.detailBody.set(msg.text)
        Toast.show('Didn’t catch that')
        return
      }
      this.mode = 'confirm'
      this.replyLabel.set('Send')
      this.detailBody.set(`Send this reply?\n\n“${this.transcript}”`)
      return
    }
    // confirm → send
    try {
      await replyTo(msg, this.transcript)
      Toast.show('Reply sent')
      this.navigation.pop()
      void this.refresh()
    } catch (err) {
      Toast.show(`Send failed: ${err instanceof Error ? err.message : 'unknown'}`)
      this.mode = 'view'
      this.replyLabel.set('Reply')
      this.detailBody.set(msg.text)
    }
  }

  private async onMarkRead(): Promise<void> {
    if (!this.selected) return
    try {
      await markRead(this.selected)
      Toast.show('Marked read')
    } catch (err) {
      Toast.show(`Mark read failed: ${err instanceof Error ? err.message : 'unknown'}`)
    }
  }

  private async onDismiss(): Promise<void> {
    const msg = this.selected
    if (!msg) return
    // Remove locally right away; server sync keeps it gone across reloads.
    this.messages.update(prev => prev.filter(m => m.id !== msg.id))
    this.navigation.pop()
    try {
      await dismiss(msg)
    } catch (err) {
      Toast.show(`Dismiss sync failed: ${err instanceof Error ? err.message : 'unknown'}`)
    }
  }

  private listPage(): UI {
    return Column({}, [
      Text({ str: this.status }).style({
        width: this.width, height: 24, fontSize: 15, textColor: colors.accent,
      }),
      Space(6),
      LazyColumn({
        data: this.messages,
        key: (m: SlackMessage) => m.id,
        space: 6,
        item: (m: SlackMessage) =>
          Column({}, [
            Text({ str: `${m.kind === 'dm' ? 'DM' : 'Mention'} · ${m.author} · ${m.channel} · ${m.time}`, maxLines: 1 })
              .style({ fontSize: 15, textColor: colors.accent }),
            Text({ str: m.text, maxLines: 2 })
              .style({ fontSize: 17, textColor: colors.text }),
          ])
            .style({
              width: this.width, padding: 10, borderRadius: 12,
              background: colors.surface, focusable: true,
            })
            .onClick(() => this.open(m)),
      }).style({ width: this.width, height: 170 }),
    ]).style({ width: this.width, height: this.height, padding: 12, background: colors.background })
  }

  private detailPage(): UI {
    return Column({}, [
      Text({ str: this.detailTitle, maxLines: 1 }).style({
        width: this.width, height: 24, fontSize: 15, textColor: colors.accent,
      }),
      Space(4),
      Scroll({}, [
        Text({ str: this.detailBody }).style({ fontSize: 18, textColor: colors.text }),
      ]).style({ width: this.width, height: 110 }),
      Space(8),
      Row({}, [
        Button({ label: this.replyLabel }).design({ kind: 'primary' })
          .style({ height: 40, borderRadius: 12 })
          .onClick(() => void this.onReplyButton()),
        Space(8),
        Button({ label: 'Mark read' }).design({ kind: 'secondary' })
          .style({ height: 40, borderRadius: 12 })
          .onClick(() => void this.onMarkRead()),
        Space(8),
        Button({ label: 'Dismiss' }).design({ kind: 'secondary' })
          .style({ height: 40, borderRadius: 12 })
          .onClick(() => void this.onDismiss()),
        Space(8),
        Button({ label: 'Back' }).design({ kind: 'secondary' })
          .style({ height: 40, borderRadius: 12 })
          .onClick(() => this.navigation.pop()),
      ]),
    ]).style({ width: this.width, height: this.height, padding: 12, background: colors.background })
  }

  protected override buildContent(): UI {
    this.setFocusWrapEnabled(true)
    return Navigation({ controller: this.navigation }, {
      list: () => this.listPage(),
      detail: () => this.detailPage(),
    })
  }
}

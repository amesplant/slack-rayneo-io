import {
  Button, Column, Page, Space, Text, TextField, Toast, UIScene, state, type UI,
} from 'rapp'
import { getReplyKey, setReplyKey } from './api'

// Phone page: one-time entry of the shared reply key (REPLY_KEY on the
// server). The key is stored in app storage on the phone; it is never
// baked into the .rpk, so the package stays safe to share.
export class PhoneScene extends UIScene {
  private readonly keyInput = state('')
  private readonly status = state('Checking saved key…')

  protected override onCreate(): void {
    void getReplyKey().then(key => {
      this.status.set(key ? 'Reply key is saved on this phone.' : 'No reply key saved yet.')
    })
  }

  private async save(): Promise<void> {
    const key = this.keyInput.get().trim()
    if (!key) {
      Toast.show('Enter the key first')
      return
    }
    await setReplyKey(key)
    this.keyInput.set('')
    this.status.set('Reply key saved. Replies, mark-read and dismiss are enabled.')
    Toast.show('Saved')
  }

  protected override buildContent(): UI {
    return Page({ width: 360, height: 700 }, [
      Column({}, [
        Text({ str: 'Slack for RayNeo iO' }).style({ fontSize: 24 }),
        Space(12),
        Text({
          str: 'Enter the reply key (the REPLY_KEY value set on the server) once. It stays on this phone and unlocks reply, mark-read and dismiss on the glasses.',
        }).style({ fontSize: 15 }),
        Space(16),
        TextField({ bind: this.keyInput, placeholder: 'Reply key', obscureText: true }),
        Space(12),
        Button({ label: 'Save key' }).design({ kind: 'primary' })
          .onClick(() => void this.save()),
        Space(16),
        Text({ str: this.status }).style({ fontSize: 14 }),
      ]).style({ padding: 20 }),
    ]).design({})
  }
}

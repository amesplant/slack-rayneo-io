import { appContext } from 'rapp'
import { SlackScene } from './SlackScene'
import { PhoneScene } from './PhoneScene'

export async function main(argv: string[]) {
  await appContext.runScene(SlackScene, { on: 'glasses' })
  await appContext.runScene(PhoneScene, { on: 'phone' })
}

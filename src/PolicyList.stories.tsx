import type { Meta, StoryObj } from '@storybook/react-vite'
import { PolicyList } from './Details'
import { readStream, scenarios, type Scenario } from './stream'
import './style.css'

const meta = {
  title: 'Inspector/Policy checks',
  component: PolicyList,
  decorators: [
    (Story) => (
      <div className="panel" style={{ maxWidth: 500 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PolicyList>
export default meta

function at(id: Scenario, ms = Infinity): StoryObj<typeof meta> {
  const frames = scenarios[id].filter((x) => x.at <= ms).map((x) => x.frame)
  return { args: { stream: readStream(frames) } }
}
export const Waiting = at('safe', 0)
export const Checking = at('safe', 900)
export const Passed = at('safe')
export const Flagged = at('flagged')
export const Interrupted = at('timeout')

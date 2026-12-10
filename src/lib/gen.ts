const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

const first = ['Synergy', 'Pivot', 'Agile', 'Disruptive', 'Scalable', 'Holistic', 'Proactive', 'Lean', 'Visionary', 'Circle-Back', 'Bandwidth', 'Deliverable']
const last = ['Steve', 'Karen', 'Brent', 'Tiffany', 'Chad', 'Muriel', 'Dale', 'Priya', 'Kyle', 'Gwen', 'Trevor', 'Linda']
export const randomName = () => `${pick(first)} ${pick(last)}`

const roles = ['Aspiring Thought Leader', 'Chief Vibes Officer', 'Serial Pivoter', 'Growth Hacker (Self-Taught)', 'Prompt Whisperer', 'Visionary Intern', 'Ninja Rockstar Guru', 'Senior Meeting Attendee']
const tails = ['Disrupting Lunch', 'Open to Work (and Snacks)', 'Ex-Future CEO', 'Reply-All Evangelist', 'Moving Fast, Breaking Prod', 'Synergizing Since Tuesday', 'Humbled and Honored', '10x Napper']
export const randomHeadline = () => `${pick(roles)} | ${pick(tails)}`

export const EMOJIS = ['💼', '🦈', '🚀', '🧠', '☕', '🤖', '🔥', '🦄']

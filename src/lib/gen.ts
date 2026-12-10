const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

const first = ['Synergy', 'Pivot', 'Agile', 'Disruptive', 'Scalable', 'Holistic', 'Proactive', 'Lean', 'Visionary', 'Circle-Back', 'Bandwidth', 'Deliverable']
const last = ['Steve', 'Karen', 'Brent', 'Tiffany', 'Chad', 'Muriel', 'Dale', 'Priya', 'Kyle', 'Gwen', 'Trevor', 'Linda']
export const randomName = () => `${pick(first)} ${pick(last)}`

const roles = ['Aspiring Thought Leader', 'Chief Vibes Officer', 'Serial Pivoter', 'Growth Hacker (Self-Taught)', 'Prompt Whisperer', 'Visionary Intern', 'Ninja Rockstar Guru', 'Senior Meeting Attendee']
const tails = ['Disrupting Lunch', 'Open to Work (and Snacks)', 'Ex-Future CEO', 'Reply-All Evangelist', 'Moving Fast, Breaking Prod', 'Synergizing Since Tuesday', 'Humbled and Honored', '10x Napper']
export const randomHeadline = () => `${pick(roles)} | ${pick(tails)}`

export const EMOJIS = ['💼', '🦈', '🚀', '🧠', '☕', '🤖', '🔥', '🦄']

const brags = [
  (n: string, s: string) => `Humbled to announce that I am, once again, ${s}. ${n} out. 🎤`,
  (_: string, s: string) => `Today I was told I am "pretty good at ${s}". I am choosing to hear "legend".`,
  (_: string, s: string) => `5 lessons ${s} taught me about leadership. Lesson 1: I have no idea. Lesson 2-5: see lesson 1.`,
  (_: string, s: string) => `Some people sleep. I practice ${s}. Hustle never clocks out. (I clocked out at 4.)`,
  (n: string, s: string) => `Excited to share that ${n} is now officially certified in ${s}. By me. Just now.`,
  (_: string, s: string) => `I got rejected from 47 jobs and then got really good at ${s}. Agree? 👇`,
  (_: string, s: string) => `My CEO asked about ${s}. I said "circle back". Never felt more powerful.`,
  (_: string, s: string) => `Unpopular opinion: ${s} is the new cardio. Fight me (in a scheduled 30-min sync).`,
  (n: string, s: string) => `${n} here. Quick reminder that ${s} is a lifestyle, not a skill. Thank you for coming to my TED talk.`,
  (_: string, s: string) => `I once mentored an intern in ${s}. They now mentor me. I have never been prouder or more confused.`,
  (_: string, s: string) => `Just spent 3 hours on ${s}. Zero results. Infinite growth. 📈`,
  (n: string, s: string) => `Thrilled to be recognized for ${s}. Thank you to my mom, my tabs, and ${n}.`,
  (_: string, s: string) => `Stop applying for jobs. Start ${s}. (I am unemployed, but my mindset is employed.)`,
  (_: string, s: string) => `A stranger at the coffee shop said "nice ${s}". I don't know what he meant but I'm leveraging it.`,
  (_: string, s: string) => `Breaking: local professional discovers ${s}. Industry experts are "not aware of this".`,
  (n: string, s: string) => `Day 1 of posting about ${s} until someone hires ${n}. Day 1 is also day 1 of being unhirable.`,
]
export const randomBrag = (name: string, skill: string) => pick(brags)(name, skill)
export const randomOf = pick

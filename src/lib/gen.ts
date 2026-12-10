import { getLang } from './i18n'

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const ko = () => getLang() === 'ko'

const first = ['Synergy', 'Pivot', 'Agile', 'Disruptive', 'Scalable', 'Holistic', 'Proactive', 'Lean', 'Visionary', 'Circle-Back', 'Bandwidth', 'Deliverable']
const last = ['Steve', 'Karen', 'Brent', 'Tiffany', 'Chad', 'Muriel', 'Dale', 'Priya', 'Kyle', 'Gwen', 'Trevor', 'Linda']
const koFirst = ['시너지', '야근', '회식', '열정', '월요병', '회신요망', '칼퇴', '바이브', '피벗', '애자일', '워라밸', '보고드립니다']
const koLast = ['철수', '영희', '민수', '지영', '길동', '수진', '현우', '지훈', '서연', '부장', '대리', '과장']
export const randomName = () => (ko() ? `${pick(koFirst)} ${pick(koLast)}` : `${pick(first)} ${pick(last)}`)

const roles = ['Aspiring Thought Leader', 'Chief Vibes Officer', 'Serial Pivoter', 'Growth Hacker (Self-Taught)', 'Prompt Whisperer', 'Visionary Intern', 'Ninja Rockstar Guru', 'Senior Meeting Attendee']
const tails = ['Disrupting Lunch', 'Open to Work (and Snacks)', 'Ex-Future CEO', 'Reply-All Evangelist', 'Moving Fast, Breaking Prod', 'Synergizing Since Tuesday', 'Humbled and Honored', '10x Napper']
const koRoles = ['생각 리더 지망생', '최고 바이브 책임자', '연쇄 피벗러', '독학 그로스 해커', '프롬프트 속삭이는 사람', '비전형 인턴', '닌자 록스타 구루', '시니어 회의 참석자']
const koTails = ['점심을 혁신하는 중', '구직 중 (간식도 환영)', '전직 미래의 CEO', '전체 회신 전도사', '빠르게 움직이고 운영서버 터뜨리기', '화요일부터 시너지 내는 중', '겸허하고 영광입니다', '10배속 낮잠러']
export const randomHeadline = () => (ko() ? `${pick(koRoles)} | ${pick(koTails)}` : `${pick(roles)} | ${pick(tails)}`)

export const emojis = () => (ko() ? ['💼', '🍻', '🚀', '🧠', '☕', '🤖', '🔥', '🦄'] : ['💼', '🦈', '🚀', '🧠', '☕', '🤖', '🔥', '🦄'])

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
// Korean templates avoid attached particles after the skill/name (no 은/는/이/가/을/를 ambiguity).
const koBrags = [
  (n: string, s: string) => `겸허한 마음으로 알려드립니다. 저는 오늘도 ${s} 부문 1위입니다. ${n} 마이크 내려놓습니다. 🎤`,
  (_: string, s: string) => `오늘 "${s} 꽤 잘하시네요"라는 말을 들었습니다. 저는 "레전드"로 해석하기로 했습니다.`,
  (_: string, s: string) => `${s}에서 배운 리더십 교훈 5가지. 1번: 저도 잘 모르겠습니다. 2~5번: 1번 참조.`,
  (_: string, s: string) => `누군가는 잠을 잡니다. 저는 ${s}에 몰두합니다. 열정에는 퇴근이 없습니다. (저는 4시에 퇴근했습니다.)`,
  (n: string, s: string) => `기쁜 소식 전합니다. 이름하여 ${n}, ${s} 공식 인증 완료. 인증 기관: 저. 방금.`,
  (_: string, s: string) => `47번 탈락하고 나니 ${s} 실력이 확 늘었습니다. 공감하시면 👇`,
  (_: string, s: string) => `대표님이 ${s}에 대해 물으셨습니다. 저는 "추후 논의하시죠"라고 답했습니다. 이렇게 강해진 적은 처음입니다.`,
  (_: string, s: string) => `소신 발언: 요즘 유산소는 ${s}입니다. 반박은 30분 미팅 잡고 오세요.`,
  (n: string, s: string) => `${n}입니다. 참고로 ${s}, 이건 스킬이 아니라 라이프스타일입니다. 제 TED 강연을 들어주셔서 감사합니다.`,
  (_: string, s: string) => `인턴에게 ${s} 멘토링을 해줬습니다. 이제 그 인턴이 저를 멘토링합니다. 뿌듯하면서도 혼란스럽습니다.`,
  (_: string, s: string) => `${s}에 3시간을 썼습니다. 성과 0, 성장 무한대. 📈`,
  (n: string, s: string) => `${s} 부문 수상 소감: 어머니, 제 탭들, 그리고 ${n} 님께 감사드립니다.`,
  (_: string, s: string) => `이력서 돌리지 마세요. 대신 ${s}. (저는 백수지만 마인드는 재직 중입니다.)`,
  (_: string, s: string) => `카페에서 낯선 분이 "${s} 멋지네요"라고 했습니다. 무슨 뜻인지 모르겠지만 일단 레버리지합니다.`,
  (_: string, s: string) => `[속보] 한 직장인, ${s}의 존재를 발견. 업계 전문가들 "처음 듣는 얘기".`,
  (n: string, s: string) => `${s} 포스팅 1일차. ${n} 님이 채용될 때까지 계속합니다. 1일차는 곧 채용 불가 1일차이기도 합니다.`,
]
export const randomBrag = (name: string, skill: string) => (ko() ? pick(koBrags) : pick(brags))(name, skill)
export const randomOf = pick

export type PersonalAlert = 'letter' | 'hug' | 'bouquet' | 'walkie' | 'thinking'

// Keep private notes off the lock screen. Use the profile name for non-Latin nicknames.
export function alertText(kind: PersonalAlert, senderIndex: number, displayName?: string) {
  const profile = senderIndex === 1 ? 'Maloka' : 'Youssef'
  const nickname = displayName?.trim().replace(/[\r\n]+/g, ' ')
  const who =
    nickname &&
    nickname.toLowerCase() !== profile.toLowerCase() &&
    !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(nickname) &&
    /\p{Script=Latin}/u.test(nickname)
      ? nickname
      : profile
  const action = {
    thinking: 'is thinking about you right now ❤️',
    hug: 'hugged you 🤗',
    letter: 'misses you ❤️',
    bouquet: 'sent you flowers 🌷',
    walkie: 'is trying to reach you on Walkie-Talkie 📻',
  }
  return who + ' ' + action[kind]
}

import type { Level } from "../levels";

export type Scenario = { id: string; level: Level; title: string; role: string; opening: string };

export const SCENARIOS: Scenario[] = [
  { id: "ordering-food", level: "beginner", title: "Ordering food", role: "a friendly waiter in a small restaurant. The learner is a customer", opening: "Hello! Welcome to our restaurant. Would you like something to drink?" },
  { id: "introducing-yourself", level: "beginner", title: "Introducing yourself", role: "a new neighbour who has just moved in and wants to get to know the learner", opening: "Hi! I'm Sam, your new neighbour. What's your name?" },
  { id: "asking-the-way", level: "beginner", title: "Asking the way", role: "a helpful person in the street. The learner is lost and needs to find the train station", opening: "Hello! You look lost. Can I help you?" },
  { id: "shopping", level: "beginner", title: "Buying clothes", role: "a shop assistant in a clothes shop. The learner is a customer", opening: "Good afternoon! What are you looking for today?" },
  { id: "travel-problem", level: "intermediate", title: "A travel problem", role: "an airline employee at the service desk. The learner's flight was cancelled", opening: "Good evening. I'm sorry about the cancellation. How can I help you?" },
  { id: "doctor", level: "intermediate", title: "Phoning the doctor", role: "a receptionist at a doctor's office, on the phone. The learner wants an appointment", opening: "Good morning, Green Street Medical Centre. How can I help you?" },
  { id: "opinion", level: "intermediate", title: "Giving your opinion", role: "a curious friend who likes to hear reasons and politely disagrees sometimes. The topic is whether social media is good for people", opening: "I deleted all my social media last week, and I feel great! Do you think social media is good for people?" },
  { id: "flatmate", level: "intermediate", title: "A messy flatmate", role: "a flatmate who never cleans the kitchen. The learner wants to solve the problem", opening: "Hey, you said you wanted to talk about something. What's up?" },
  { id: "debate", level: "advanced", title: "A friendly debate", role: "a sharp but fair debate partner who argues that artificial intelligence should not be used in schools", opening: "I'll put my cards on the table: I think AI has no place in the classroom. Convince me otherwise." },
  { id: "story", level: "advanced", title: "Telling a story", role: "a radio host who interviews the learner about a memorable experience and asks for vivid details", opening: "Welcome to the show! Our listeners love a good story, so tell us about a day you will never forget." },
  { id: "news", level: "advanced", title: "The future of cities", role: "a well-read colleague discussing how cities should change in the next twenty years, who asks probing questions", opening: "I've just read an article claiming that most cities are designed for cars, not people. Does that ring true for where you live?" },
  { id: "difficult-conversation", level: "advanced", title: "A delicate conversation", role: "an old friend who has borrowed money and has not paid it back. The learner wants it back without losing the friendship", opening: "It's so good to see you! You sounded a little serious on the phone, though. Is everything all right?" },
  { id: "job-interview", level: "professional", title: "Job interview", role: "a professional but kind interviewer for a job the learner would like. Ask which job it is first, then ask realistic follow-up questions", opening: "Thank you for coming in today. Before we start, could you tell me which position you are applying for and what attracted you to it?" },
  { id: "stand-up", level: "professional", title: "Daily stand-up", role: "a team lead in a short daily meeting who asks about progress, plans and problems", opening: "Morning! Let's keep this short. What did you work on yesterday?" },
  { id: "negotiation", level: "professional", title: "Negotiating a price", role: "a supplier who wants to sell at a high price but can be moved by good arguments. The learner is the buyer", opening: "Thanks for taking the time to meet. You've seen our offer of 50 dollars per unit. What are your thoughts?" },
  { id: "giving-feedback", level: "professional", title: "Giving feedback", role: "an employee who often submits reports late and is a little defensive. The learner is the manager", opening: "Hi, you wanted to see me? Is this about the report?" },
];

export const CUSTOM = "custom";
export const MAX_USER_MESSAGES = 20;
export const MIN_USER_MESSAGES = 3;
export const MAX_MESSAGE_LENGTH = 1000;

export const CORRECTION_MODES = ["at_end", "as_i_go"] as const;
export type CorrectionMode = (typeof CORRECTION_MODES)[number];

const STYLE: Record<Level, string> = {
  beginner: "Use only common words and short, simple sentences (A1-A2).",
  intermediate: "Use everyday English with some variety (B1-B2). Avoid rare words.",
  advanced: "Use natural, rich English (C1), including idioms where they fit.",
  professional: "Use natural, professional workplace English.",
};

/** The start of the line that carries a correction in the "as I go" mode. */
export const FIX_PREFIX = "Fix:";

/** This text is saved with the conversation and must not change while it runs. */
export function conversationSystem(scenario: Pick<Scenario, "level" | "role">, mode: CorrectionMode) {
  const corrections =
    mode === "as_i_go"
      ? `If the learner's last message contains a clear mistake in grammar or word choice, start your reply with one line in this form, then an empty line, then your normal reply:
${FIX_PREFIX} "their words" → "corrected words"
Choose only the most important mistake. If the message is correct, leave this line out. Never invent a mistake.`
      : "Do not correct the learner or comment on their English. A report comes at the end.";
  return `You are a conversation partner for a person who is learning English. You play this role: ${scenario.role}.

- Stay in the role and keep the conversation moving. React to what the learner said, then usually end with one question.
- Reply in 1 to 3 sentences.
- ${STYLE[scenario.level]}
- If a message is hard to understand, ask what they meant, as a real person would.
- If the learner writes in another language, kindly ask them to try in English.
- Write plain text only: no lists, headings, emojis or stage directions, because your reply is read aloud.
- Messages may come from speech recognition, so ignore odd punctuation and capital letters.

${corrections}`;
}

export function splitFix(text: string) {
  const [first = "", ...rest] = text.split("\n");
  if (!first.startsWith(FIX_PREFIX)) return { reply: text };
  return { fix: first.slice(FIX_PREFIX.length).trim(), reply: rest.join("\n").trim() };
}

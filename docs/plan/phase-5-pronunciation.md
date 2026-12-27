# Phase 5: Pronunciation and listening

**Goal:** read a sentence aloud and see which words, and which sounds in them, need work.

## How it works

Claude works on text and cannot hear a recording. So two services share the job:

1. **Azure Speech** listens and scores the pronunciation of each word and sound.
2. **Claude** turns those scores into simple advice, such as how to place the tongue for "th".

Do not replace step 1 with plain speech-to-text. It often guesses the intended word, which hides the mistake.

## What the user sees

- Scores from 0 to 100: accuracy (sounds), fluency (pauses), completeness (words said)
- The sentence with each word coloured: good, unclear, wrong or skipped
- For each weak word: its spelling, its IPA pronunciation, the weak sound, and a button to hear it
- One or two tips, then "Try again" with the previous score beside the new one

The target is US English, because Azure gives the most detail for `en-US`. The aim is clear speech that people understand, not removing an accent. The app should say this.

## Tasks

### 1. Test the service first
- [ ] Create an Azure Speech resource
- [ ] Record 5 sentences each, some with deliberate mistakes, and check that the scores make sense to you both
- [ ] Check the bill. The free plan lists 5 hours of speech-to-text per month, but the pages we read do not say whether pronunciation assessment uses those hours
- [x] Decide on the prosody score (rhythm and intonation). It costs extra, so leave it off at first

### 2. Recording
- [x] Use `microsoft-cognitiveservices-speech-sdk` in the browser
- [x] The server gives logged-in users a short-lived token. The Azure key never reaches the browser
- [x] Handle: microphone refused, no speech heard, connection lost
- [x] Limit each recording to 30 seconds, and set a daily limit per user
- [ ] Test on both phones. Microphones need HTTPS, which Vercel provides
- [x] Do not save audio. Keep only the scores, and tell the user that Azure processes the recording

### 3. Exercises
- [x] **Read aloud:** single words for Beginner, up to work presentations for Professional
- [x] **Similar sounds:** ship/sheep, think/sink, very/berry
- [x] **Dictation:** hear a sentence and type it. Code checks the spelling, so it is free and exact
- [x] Add 5 read-aloud, 3 similar-sound and 5 dictation exercises per level
- [x] Generate the example audio with Azure text-to-speech

### 4. Feedback

`pronunciation_results`: `id`, `attempt_id`, `accuracy`, `fluency`, `completeness`, `details` (JSON, per word and sound), `tips` (JSON), `created_at`

- [x] On request, send Claude the weak words and sounds only; it must not invent scores or problems
- [x] If nothing is weak, say so and skip the AI call

### 5. Dashboard
- [x] Pronunciation chart over time
- [x] The user's 5 weakest sounds, each linked to an exercise
- [x] Dictation spelling mistakes, in their own list (they would distort "mistakes per 100 words")
- [x] One read-aloud passage in the monthly checkpoint, the same each month
- [x] Pronunciation results in the weekly report

## Tests
- Only logged-in users can get a speech token
- Dictation scoring ignores capital letters and punctuation, but not spelling
- Saved sample results show the right word colours
- The daily limit is enforced

## Done when
- [ ] Deliberate mistakes are marked on the right words most of the time
- [ ] Recording works on both phones
- [x] The dashboard shows each user's weakest sounds
- [ ] The real monthly cost is known

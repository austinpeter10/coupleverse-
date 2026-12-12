# CoupleVerse

A minimal, two-player long-distance couples question game.

## Included
- 1,120 distinct questions, each with four answer choices.
- Seven categories: Cute & Romantic, Spicy & Flirty, Funny & Weird, Memories, How Well Do You Know Me?, Future Together, Truth or Dare.
- Private two-player rooms with invite links.
- Real-time synchronized answers, reveal, rounds and match score.
- Spicy category requires an 18+ confirmation from the room creator; keep it optional and skip anything uncomfortable.

## Run locally
1. Install Node.js 18+.
2. In this folder run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in two browser windows.

## Deploy online
Deploy this folder as a Node web service on a host that supports persistent WebSocket connections (for example Render or Railway). Set the start command to `npm start`. Use one running instance unless you add shared room state / a Socket.IO adapter. Once deployed, share the room invite URL generated inside the game.

## Important
Rooms are held in server memory. Restarting the server clears active rooms. This starter is suitable for a private game launch/test; production use should add persistent room storage, rate limiting, moderation/reporting, and a privacy policy. Do not use the match percentage as a relationship-quality score.

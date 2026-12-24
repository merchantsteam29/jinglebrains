# 🧠🎄 Jingle Brains

A Christmas game show for the whole family. The TV or laptop runs the show, and everyone plays on their own phone.

## How to play
1. On the TV or laptop, open the game and press **📺 Host on this screen**. You can also bookmark `index.html?host`.
2. Everyone scans the QR code or opens the link, types the room code, picks a face and joins **Team Elf 🧝** or **Team Reindeer 🦌**. Mix the kids and grown-ups!
3. Press **▶ Start the show!**

Three rounds:
- **🎅 Christmas Trivia**: easy questions for little ones and harder ones for grown-ups. Faster right answers score more (500–1000 pts).
- **🤔 Emoji Guess**: work out the Christmas movie or song from the emoji.
- **👪 The Family Round**: your own questions, plus "Who is most likely to…" votes where the family's top pick is the right answer.

A team's score is the **average** of its players' scores, so a team of 2 can beat a team of 5.

**Your own questions:** in the lobby, press **✏️ Family questions**. Leave the wrong answers blank and the game fills them in with players' names. Questions are saved in that browser.

**Host keys:** Space, Enter or → goes to the next screen. Untick *Auto-advance* if you'd rather move on by hand.

## Hosting
It's a static site, so GitHub Pages works. Phones connect directly to the TV over WebRTC using PeerJS's free public broker, so there's no server to run. Phones need internet access, and the TV must be opened from the web link, not a local file, so phones can follow the QR code.

Testing tip: add `?host&bots=5` to the URL to fill the room with bot players.

## Files
- `js/host.js`: game flow, scoring, TV screens and the question editor
- `js/player.js`: the phone controller
- `js/net.js`: PeerJS room codes (one host, many phones)
- `js/questions.js`: trivia, emoji and "most likely to" question banks
- `js/audio.js`: synthesized Jingle Bells loop and sound effects (WebAudio)
- `js/fx.js`: snow, confetti and helpers

# Decide

Your coding agent asks. You fill in a sentence, and see what every answer leads to.

![A question in Decide: a sentence with blanks on the left, and a phone that shows the answer on the right](docs/home-screen.png)

Agents are good at asking "A, B or C?". Some questions can't be answered that way: how something should look, what
should happen when it fails, which parts of three ideas go together. Decide is for those. For everything else, your
agent's own question tool is faster, and the skill tells the agent so.

- **Your answer is a sentence.** Fill the blanks, and the agent reads exactly what you read.
- **Every answer shows what it leads to:** a phone or desktop picture, a terminal, steps, files, numbers side by side,
  a change in wording, or a running web page. A question without an example is refused.
- **Mix parts.** Take the shape from one idea and the colour from another. Ask for new ideas for one part, and the
  rest stays chosen.
- **Leave it open.** Go without a part, or leave a blank and let the agent decide.
- **One page for all your projects and agents.** Works with anything that can run a command: Claude Code, Codex,
  OpenCode, Gemini CLI and others.
- **Nothing gets lost.** If the agent stops, your answer waits for the next one. Decisions go into `DECISIONS.md` in the
  project.

## Install

You need Python 3.11 or newer, on macOS or Linux. There is nothing else to install.

```bash
git clone https://github.com/muthhukumar/decide ~/decide
mkdir -p ~/.local/bin && ln -s ~/decide/decide ~/.local/bin/decide   # a folder on your PATH
decide ask ~/decide/examples/home-screen.toml                        # try it
```

Then give your agent the skill, so it knows when and how to ask:

```bash
mkdir -p ~/.claude/skills && ln -s ~/decide/skills/decide ~/.claude/skills/decide   # Claude Code
mkdir -p ~/.agents/skills && ln -s ~/decide/skills/decide ~/.agents/skills/decide   # agents that read ~/.agents
```

No skills in your agent? Put this in its instructions file: *When a list of options can't answer a question, run
`decide help` and ask with `decide`.*

## Use

You don't have to do anything. The page opens when an agent has a question.

| On the page | |
|---|---|
| `1` to `9` | Choose an answer. Press it again to let it go |
| `←` `→` | Go to another blank |
| `Enter` | Send |
| Point at an answer | See it without choosing it |

| Command | |
|---|---|
| `decide open` | Open the page again |
| `decide ask FILE` | Ask, and wait for the answer |
| `decide try FILE` | Check a question and look at it first |
| `decide answers` | Answers that came after the agent had stopped |
| `decide help` | How to write a question |

A question is a small file:

```toml
ask = "What should the notes app do without internet?"
say = "When I'm offline, {save}."

[save]
title = "Saving while offline"
[save.Later]
say = "save here and send it later"
flow = "You write on the train -> *It is saved on the phone -> It is sent by itself"
[save.Never]
say = "don't let me write"
flow = "You open a note on the train -> *It says: read only -> You write it later"
```

## Make it yours

Put these in `~/.config/decide`, and agents can use them in their pictures:

| File | |
|---|---|
| `wallpaper.jpg` | Your phone's wallpaper |
| `apps/mail.svg` | The icon of an app |
| `looks.json` | Colours for your icons (a hue from 0 to 360, 0 for none) and your own looks, in the format of [`web/looks.json`](web/looks.json) |

## Your privacy

- Only your own computer can open the page: `127.0.0.1:4747`. Other websites can't read it or answer for you.
- Questions and answers are kept in `~/.local/share/decide`. Nothing is sent anywhere.
- In a public GitHub repository, `DECISIONS.md` and `.decide/` stay out of git, because your own words are in them. To know
  that, Decide asks github.com once for each question if the repository is public.
- A web page used as an example runs in a sealed frame. It can load things from the internet, but it can't reach your
  other questions.

## Change it

| Part | What it does |
|---|---|
| `decide` | The command and the small server behind the page |
| `guide.md` | What `decide help` prints. The tests run its examples |
| `web/app.js` | The page: the sentence, the choices, sending |
| `web/draw.js` | How an example is drawn |
| `web/looks.json` | The looks and app icons that are built in |

`python3 -m unittest` runs the tests, in a temporary place and not on your real questions.

## Licence

MIT. The font is [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), under the
[SIL Open Font License](web/assets/OFL.txt).

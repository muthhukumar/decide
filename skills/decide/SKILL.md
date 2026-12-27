---
name: decide
description: Ask the user a question that a list of options can't answer, on a page that shows what each answer leads to. Use only when the user has to see something to decide (a look, a layout, motion, wording in place), wants to mix parts of several options, or has to follow what happens step by step in each case, including when it fails. For simpler questions use the harness's own question tool instead (AskUserQuestion, question, ask, ask_user_question). Also use when the user says "use decide", "show me in decide" or "open the decide page again", and run `decide answers` when you start in a project that has a .decide folder, because the user may have answered after the last agent stopped.
---

# Decide

Some questions can only be answered by seeing what happens. `decide` shows such a question on one page,
brings the answer back to any harness, and writes it in the project's `DECISIONS.md`.

## Is it a question for Decide?

Ask yourself: would a name and one line for each option be enough to answer it well?

| | Use |
|---|---|
| **Yes.** Which branch, yes or no, one library or another, a clear trade-off | Your harness's own question tool. Without one, ask in a plain message |
| **No.** The user has to see it, mix parts of several options, or follow what happens in each case | Decide |

- It is slower for you and for the user, so when in doubt, use your own question tool.
- Don't ask at all what you can find in the code, `DECISIONS.md` or the project's other notes. For a small
  thing that is easy to change later, choose, go on, and say what you chose.
- **A new look** always belongs here. Follow the `pick-design` skill too, if there is one.

## How

1. Run `decide help` and read it. It has the format, with an example of each kind.
2. Write `.decide/<name>.toml` in the project. Name it after the subject: `top-bar`, not `question-1`.
3. `decide try .decide/<name>.toml` tells you what is wrong and gives a link that the user doesn't see.
   Look at it in a browser at 1440x900. Is the sentence good English with every answer in it? Does each
   example show what happens to the user, and not how the code works?
4. `decide ask .decide/<name>.toml` opens the page and waits. Run it in the background if your shell
   stops long commands. Go on with work that doesn't depend on the answer.
5. Tell the user in the chat, in one line, that a question is waiting.
6. Do what the answer says. If it says "you decide", decide, and tell them what you chose.

## Pitfalls

- **Git:** `DECISIONS.md` and `.decide/` hold the user's own words. In a public GitHub repository `decide`
  keeps them out of git, so never force them in. In a private one, commit them with the work.
- **They want other ideas, or it wasn't clear:** change the file and ask again under the same name. What
  they already chose stays chosen. New ideas means different ideas, not the same ones moved a few pixels.
- **Your shell stopped the command:** the answer is not lost. `decide wait` waits again, and
  `decide answers` prints what no agent has read.
- **The page is closed:** `decide open`.
- **Don't write the answer down again.** It is in `DECISIONS.md` already.
- **The user is away from their computer:** the page opens only there. If they can't wait, ask in a plain message.
- **Never build on an answer that hasn't come.** A suggestion of yours is not an answer.

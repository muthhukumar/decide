IS IT A QUESTION FOR DECIDE?

Only if a list of options can't answer it: the user has to see it, mix parts, or follow what happens in each case.
If a name and one line for each option are enough, use your own question tool. It is faster for everyone.


HOW TO WRITE A QUESTION

A question is a small TOML file. The user sees one sentence with blanks, fills them, and the example beside it changes.
Put it in the project as .decide/<name>.toml. The name says what it is about: top-bar, not question-2.

  ask      the question, in simple words
  say      the answer as one or two sentences, with one {blank} for each thing to decide
  [blank]  a table for each blank. title: its name on the page
  [blank."Answer name"]  a table for each answer (2 to 8)
      say        the words that go in the blank. Read the whole sentence with them in it: is it good English?
      why        the main reason or the price, in a few words (optional)
      suggested  true for the one you would take (optional)
      and what it looks like, see below

The user can always leave a blank open. Then you decide, and you tell them what you chose.

What makes a good question:
- Every answer shows what happens to the user, with real names and real numbers. Not "Approach A: caching layer".
- Answers differ in idea, not by a few pixels. Leave out what was turned down before (see DECISIONS.md).
- Never invent a number. If you did not measure it, don't show it as `numbers`.
- One question may have several blanks when they are about the same thing, so parts can be mixed.
- technical = true at the top: your suggested answers start filled in. Use it when the user will mostly trust you.


ANSWERS IN WORDS: each answer has exactly one of these

  terminal   what the user types and sees. Line starts: "$ " typed, "✓ " good, "! " careful, "# " quiet, "-- " something happens
  flow       steps in order: "You tap the app -> *A page says why -> The app opens". A * marks the step that matters
  text       plain sentences, for names and wording
  files      "+ new.kt", "~ changed.kt", "- gone.kt", one on a line
  numbers    "Cold start 412 ms", one on a line. Use the same names in every answer: they are shown side by side
  change     "- the old wording" and "+ the new wording"
  image      a picture beside the question file: "shots/a.png"
  page       an HTML file beside the question file, running and clickable: "a.html". Set size = "390x780" at the top for a phone
  url        a running page: "http://localhost:5173/?v=a"

Any of them can show several moments. Then it is a table, and the page gets a switch. Show the failure too:

  ask = "You run a build, but the build server is off. What then?"
  say = "If the server is off, {start}."
  technical = true

  [start]
  title = "The server is off"

  [start."Start it for me"]
  say = "start one for this command only"
  why = "It ends with the command"
  suggested = true
  [start."Start it for me".terminal]
  "It works" = """
  $ build run
  # started a server for this command
  ✓ 214 files built"""
  "You close the terminal" = """
  $ build run
  -- you close the terminal
  ! the build stops too"""

  [start."Stop and say so"]
  say = "stop and tell me"
  [start."Stop and say so".terminal]
  "It works" = """
  $ build run
  ! the server is off. Start it: build serve"""
  "You close the terminal" = """
  $ build serve &
  -- you close the terminal
  ✓ the build goes on"""


HOW SOMETHING LOOKS: one picture for the question, and every blank changes a part of it

Put the picture at the top as phone (360x780), desktop (1280x800) or piece (one component, 480x360). size = "360x620" changes that.
It is HTML. css is for all of it. Use the project's real colours, type, sizes and content.
Mark each part with part="blank", then every answer gives that part a look with one of:

  css    rules for the whole picture that count only while this answer is chosen
  html   what stands in the place of {blank} in the picture, when answers differ in more than style
  look   a finished look: {looks}

"Without" is always there. Its words are `without` under [blank] (`without = false` takes it away).
Write calc(20px * var(--size)), var(--space) or var(--roundness) and the user can tune them.
at="Evening" on an element shows it only in that moment. The page gets a switch for the moments.

Built in, for a phone's home screen: <wallpaper></wallpaper>, <panel>, <search>Search</search> and
<apps part="icons" lit="now">mail* chat* camera</apps>. A * is an app that is lit, in its own colour.
Apps with an icon: {apps}.

  ask = "How should the top bar look once the page scrolls?"
  say = "When I scroll, {bar}, and the title is {title}."
  css = """
  main { position: absolute; inset: 0; padding: 8px 20px; } p { margin: 0 0 22px; font-size: 18px; }
  header { position: absolute; inset: 0 0 auto; height: 88px; padding: 24px 20px; } b { font-size: 24px; }"""
  phone = """
  <main><p>Maps 2.4 is ready</p><p>Notes 1.9 is ready</p><p>Mail 0.8 is downloading</p></main>
  <header part="bar"><b part="title">Updates</b></header>"""

  [bar]
  title = "The bar"
  without = "it goes away"
  [bar.Fade]
  say = "the page fades under the bar"
  css = "header { background: linear-gradient(#0D0E0E 45%, transparent); }"
  [bar.Solid]
  say = "the bar turns solid"
  css = "header { background: #1B1D1D; }"

  [title]
  title = "The title"
  without = "as it is"
  [title.Small]
  say = "smaller"
  css = "b { font-size: calc(17px * var(--size)); }"


ASKING

1. decide try .decide/top-bar.toml     says what is wrong with it, and gives a link. Look at it before the user does, at 1440x900
2. decide ask .decide/top-bar.toml     opens the page and waits. Run it in the background if your shell stops long commands
3. Do what the answer says. It is already written in DECISIONS.md, so don't write it down again
4. If the user wants other ideas, change the file and ask again under the same name. The other choices stay chosen

The answer may come in a minute or tomorrow. Go on with other work, and never guess an answer that is still open.
When you start in a project, run `decide answers`: the answer may have come after the last agent stopped.

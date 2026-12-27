"""python3 -m unittest, in this folder. Runs the real command and the real server, in a temporary place."""
import contextlib, importlib.machinery, importlib.util, io, json, os, re, socket, subprocess, sys, tempfile, textwrap, unittest, urllib.error, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORDS = '''
ask = "Which store?"
say = "Keep the notes in {store}."
[store]
title = "The store"
[store.SQLite]
suggested = true
flow = "Write a note -> *One file -> Done"
[store.Files]
flow = "Write a note -> *One file for each note -> Done"
'''


class Decide(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name).resolve() / "notes"
        (self.dir / ".git").mkdir(parents=True)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        self.env = os.environ | {"DECIDE_HOME": str(self.dir.parent / "home"), "DECIDE_CONFIG": str(self.dir.parent / "config"), "DECIDE_PORT": str(self.port), "DECIDE_OPEN": "0"}
        self.addCleanup(self.stop)

    def stop(self):
        try:
            os.kill(self.http("/health")["pid"], 15)
        except OSError:
            pass

    def file(self, text, name="store.toml"):
        f = self.dir / ".decide" / name
        f.parent.mkdir(exist_ok=True)
        f.write_text(textwrap.dedent(text))
        return str(f)

    def run_(self, *args):
        r = subprocess.run([sys.executable, HERE / "decide", *args], cwd=self.dir, env=self.env, capture_output=True, text=True, timeout=20)
        return r.returncode, r.stdout + r.stderr

    def ask(self, text=WORDS):
        """Ask in the background, as an agent does, and come back when the page can show it."""
        p = subprocess.Popen([sys.executable, HERE / "decide", "ask", self.file(text), "--from", "Tester"], cwd=self.dir, env=self.env, stdout=subprocess.PIPE, text=True)
        self.addCleanup(lambda: (p.kill(), p.wait(), p.stdout.close()))
        said = p.stdout.readline()
        while "Waiting" not in said and "already" not in said:
            said += p.stdout.readline()
        return p

    def http(self, path, body=None, **headers):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", json.dumps(body).encode() if body else None, {"content-type": "application/json"} | headers)
        with urllib.request.urlopen(r, timeout=5) as f:
            data = f.read()
            return json.loads(data) if "json" in f.headers["content-type"] else data

    def answer(self, round=1, **more):
        return self.http("/answer", {"id": "notes-store", "round": round, "kind": "answer", "choice": {"store": "Files"}, "tune": {}, "others": [], "words": "", "said": "Keep the notes in files."} | more)

    def refused(self, code, f, *a, **k):
        with self.assertRaises(urllib.error.HTTPError) as e:
            f(*a, **k)
        e.exception.close()
        self.assertEqual(e.exception.code, code)

    def test_the_answer_comes_back_and_is_written_down(self):
        p = self.ask()
        self.answer(words="keep it simple")
        out = p.communicate(timeout=5)[0]
        self.assertIn("Keep the notes in files.\nIn their words: “keep it simple”", out)
        self.assertIn('Choice: {"store": "Files"}', out)
        kept = (self.dir / "DECISIONS.md").read_text()
        self.assertIn("## Which store?", kept)
        self.assertIn("Not chosen: The store: SQLite.", kept)
        self.assertTrue(self.http("/state")[0]["read"])

    def test_an_answer_outlives_the_agent(self):
        p = self.ask()
        p.kill()
        self.answer()
        self.assertIn("Keep the notes in files.", self.run_("answers")[1])
        self.assertIn("No new answers.", self.run_("answers")[1])

    def test_asking_the_same_again_gives_the_answer_and_no_second_question(self):
        self.ask().kill()
        self.answer()
        self.assertIn("Keep the notes in files.", self.run_("ask", self.file(WORDS))[1])
        self.assertEqual(self.http("/state")[0]["round"], 1)

    def test_a_picture_asked_again_is_the_same_question(self):
        picture = 'ask = "Which?"\nsay = "Make it {tone}."\nphone = "<p part=tone>Hi</p>"\n[tone]\ntitle = "Tone"\n[tone.Dark]\ncss = "p { color: #888; }"\n'
        self.ask(picture).kill()
        self.ask(picture)
        self.assertEqual(self.http("/state")[0]["round"], 1)

    def test_a_new_round_keeps_what_he_chose(self):
        two = WORDS.replace("in {store}.", "in {store}, {when}.") + '[when]\ntitle = "When"\n[when.Now]\ntext = "now"\n[when.Later]\ntext = "later"\n'
        p = self.ask(two)
        self.answer(choice={"store": "Files", "when": "Now"}, others=["when"])
        self.assertIn("other ideas for: when", p.communicate(timeout=5)[0])
        self.assertFalse((self.dir / "DECISIONS.md").exists())  # nothing is settled yet
        self.ask(two.replace("Later", "Tomorrow"))
        q = self.http("/state")[0]
        self.assertEqual((q["round"], q["keep"], q["answer"]), (2, {"store": "Files"}, None))
        self.refused(409, self.answer, round=1)  # the old page is still open somewhere

    def test_a_changed_mind_replaces_the_decision_and_leaves_his_own_notes(self):
        self.ask()
        self.answer()
        f = self.dir / "DECISIONS.md"
        f.write_text(f.read_text() + "\n## My own note\nStays.\n")
        self.answer(choice={"store": "SQLite"}, said="Keep the notes in sQLite.")
        text = f.read_text()
        self.assertEqual(text.count("## Which store?"), 1)
        self.assertIn("in sQLite.", text)
        self.assertIn("## My own note\nStays.", text)
        self.answer(kind="none", choice={}, said="None of these.")
        self.assertNotIn("Which store?", f.read_text())

    def test_a_question_without_an_example_is_refused(self):
        code, out = self.run_("ask", self.file(WORDS.replace('flow = "Write a note -> *One file -> Done"', "").replace("{store}", "{shop}") + 'colour = "red"\n'))
        self.assertEqual(code, 1)
        for problem in ("[store.SQLite] needs one example", "one {blank} for each thing", "I don't know `colour`"):
            self.assertIn(problem, out)
        self.assertFalse((self.dir.parent / "home").exists())

    def test_a_blank_can_be_called_phone(self):
        code, out = self.run_("try", self.file(WORDS.replace("{store}", "{phone}").replace("[store", "[phone")))
        self.assertEqual(code, 0, out)

    def test_every_example_in_the_guide_works(self):
        found = re.findall(r"(?ms)^  ask = .*?(?=^\S)", (HERE / "guide.md").read_text())
        self.assertEqual(len(found), 2)
        for i, text in enumerate(found):
            code, out = self.run_("try", self.file(text, f"guide-{i}.toml"))
            self.assertEqual(code, 0, out)
        for f in sorted((HERE / "examples").glob("*.toml")):
            code, out = self.run_("try", str(f))
            self.assertEqual(code, 0, out)
        self.assertEqual(self.http("/state"), [])  # a try is never shown to the user

    def test_the_users_own_looks_and_icons_are_added(self):
        yours = self.dir.parent / "config"
        (yours / "apps").mkdir(parents=True)
        (yours / "apps" / "mail.svg").write_text("<svg>mine</svg>")
        (yours / "looks.json").write_text('{"apps": {"mine": 12}, "looks": {"paper": {"base": "background: #fff;"}}}')
        self.run_("open")
        looks = self.http("/looks.json")
        self.assertEqual((looks["apps"]["mine"], looks["wallpaper"]), (12, False))
        self.assertTrue({"paper", "glass"} <= looks["looks"].keys() and "mail" in looks["apps"])
        self.assertEqual(self.http("/assets/apps/mail.svg"), b"<svg>mine</svg>")
        self.assertIn(b"<svg", self.http("/assets/apps/chat.svg"))
        self.assertIn("mine", self.run_("help")[1])

    def test_the_words_stay_out_of_a_public_repository(self):
        loader = importlib.machinery.SourceFileLoader("decide", str(HERE / "decide"))
        decide = importlib.util.module_from_spec(importlib.util.spec_from_loader("decide", loader))
        sys.dont_write_bytecode = True
        loader.exec_module(decide)
        repo = self.dir.parent / "repo"
        subprocess.run(["git", "init", "-q", repo], check=True)
        ignored = lambda: subprocess.run(["git", "-C", repo, "check-ignore", "DECISIONS.md", ".decide/a.toml"], capture_output=True, text=True).stdout.split()
        for seen, out in ((False, []), (None, []), (True, ["DECISIONS.md", ".decide/a.toml"])):
            decide.public = lambda _: seen
            with contextlib.redirect_stdout(io.StringIO()) as said:
                decide.keep_out_of_git(repo)
            self.assertEqual(ignored(), out)
            self.assertEqual(bool(said.getvalue()), seen is not False)

    def test_only_this_page_can_answer(self):
        self.ask()
        self.refused(403, self.http, "/state", host="evil.example")
        self.refused(404, self.http, "/answer", {"id": "notes-store"}, **{"content-type": "text/plain"})
        self.refused(409, self.answer, id="../../etc")

    def test_only_files_beside_the_question_are_served(self):
        (self.dir / "secret.txt").write_text("no")
        self.file("<h1>A page</h1>", "a.html")
        self.file("hidden", ".env")
        self.ask(WORDS.replace('flow = "Write a note -> *One file -> Done"', 'page = "a.html"'))
        key = self.http("/state")[0]["key"]
        self.assertIn(b"A page", self.http(f"/files/{key}/a.html"))
        for bad in (f"/files/{key}/../secret.txt", f"/files/{key}/%2e%2e/secret.txt", f"/files/{key}/.env", "/files/wrong/a.html", "/../decide", "/files/"):
            self.refused(404, self.http, bad)


if __name__ == "__main__":
    unittest.main()

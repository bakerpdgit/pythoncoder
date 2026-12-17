"""Shared by the Parsons GCSE book generators (scripts/build_parsons_gcse*.py).

Each generator declares its sections and puzzles with section() and puzzle(),
then calls build(). Each guide's example run comes from running the answer.
"""
import io
import json
import os
import re
import sys
import textwrap

HOW_TO = """\
> **How a Parsons puzzle works.** The lines of a working program have been
> mixed up. Drag each line by its ⠿ handle (or click it and press **Alt+↑** /
> **Alt+↓**) until the program is in the right order, then press **Submit**.
> Lines without a handle are fixed and stay where they are. Some puzzles
> include **distractors**, lines that do not belong. Hide those with the eye
> button. You can **Run** your arrangement at any time to see what it does.
"""

STUDENT_INDENT = """\
> **You set the indentation in this puzzle.** Click a line and use **←** / **→**
> (or the ‹ › buttons) to move it in or out. Indentation decides which lines
> belong inside an `if`, `else` or loop.
"""

SECTIONS = []


def section(folder, sid, name):
    s = {"folder": folder, "id": sid, "name": name, "puzzles": []}
    SECTIONS.append(s)
    return s


def puzzle(sec, name, task, py, inputs=None, indent="given", note="", runs=1, intro="", files=None,
           picture=False, questions=None):
    """files: data files the program reads, {name: text}, shown in the guide and
    mounted beside the puzzle. picture: a turtle puzzle, whose guide shows the
    answer's drawing (Coder's turtle preview, from a hidden clean copy).
    questions: things to think about once it is solved, not marked."""
    sec["puzzles"].append({
        "name": name, "task": textwrap.dedent(task).strip(), "py": textwrap.dedent(py).lstrip("\n"),
        "inputs": inputs or [[]], "indent": indent, "note": textwrap.dedent(note).strip(),
        "runs": runs, "intro": textwrap.dedent(intro).strip(),
        "files": {k: textwrap.dedent(v).lstrip("\n") for k, v in (files or {}).items()}, "picture": picture,
        "questions": [" ".join(textwrap.dedent(q).split()) for q in (questions or [])],
    })


# ── Writing ─────────────────────────────────────────────────────────────────

MARKER = re.compile(r"^\s*#\s*(start|end)\b", re.I)
DISTRACTOR = re.compile(r"\s*#\s*distractor\s*$", re.I)


def answer_program(src):
    return "\n".join(l for l in src.split("\n") if not MARKER.match(l) and not DISTRACTOR.search(l)) + "\n"


def transcript(program, inputs, files=None, number=0):
    """What the answer prints on these inputs, and the files it wrote ({name: text}).

    As in the book checker: random is seeded by the run's number, time.sleep()
    does not wait, the turtle is the stand-in, and the run happens in a fresh
    folder holding the puzzle's data files."""
    import random
    import shutil
    import tempfile
    import time
    import types
    out = io.StringIO()
    feed = list(inputs)

    def fake_input(prompt=""):
        value = feed.pop(0)
        out.write(prompt + value + "\n")
        return value

    turtle = types.ModuleType("turtle")
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "parsons_gcse_turtle.py"), encoding="utf-8") as f:
        exec(f.read(), turtle.__dict__)
    saved = sys.modules.get("turtle"), time.sleep, os.getcwd()
    sys.modules["turtle"] = turtle
    time.sleep = lambda seconds: None
    random.seed(1000 + number)
    work = tempfile.mkdtemp()
    for name, text in (files or {}).items():
        with open(os.path.join(work, name), "w", encoding="utf-8", newline="") as f:
            f.write(text)
    os.chdir(work)
    real = sys.stdout
    sys.stdout = out
    try:
        exec(compile(program, "answer.py", "exec"), {"input": fake_input, "__name__": "__main__"})
        written = {}
        for name in sorted(os.listdir(work)):
            with open(os.path.join(work, name), encoding="utf-8", newline="") as f:
                text = f.read()
            if (files or {}).get(name) != text:
                written[name] = text
    finally:
        sys.stdout = real
        os.chdir(saved[2])
        shutil.rmtree(work, ignore_errors=True)
        time.sleep = saved[1]
        if saved[0] is None:
            del sys.modules["turtle"]
        else:
            sys.modules["turtle"] = saved[0]
    if feed:
        raise SystemExit("unused inputs: " + repr(feed))
    return out.getvalue().rstrip("\n"), written


def unwrap(md):
    """One line per paragraph: Coder's guide renderer turns a newline inside an
    ordinary paragraph into a line break. A quote block (every line starting
    `>`) stays a quote, also written as one line."""
    paras = []
    for para in re.split(r"\n\s*\n", md.strip()):
        raw = [l.strip() for l in para.split("\n") if l.strip()]
        quoted = all(l.startswith(">") for l in raw)
        lines = [re.sub(r"^>\s?", "", l).strip() for l in raw]
        text = " ".join(l for l in lines if l)
        paras.append("> " + text if quoted else text)
    return "\n\n".join(paras)


def guide(p, number):
    parts = [f"# {number}. {p['name']}", ""]
    if p["intro"]:
        parts += [unwrap(p["intro"]), ""]
    parts += [unwrap(p["task"]), ""]
    program = answer_program(p["py"])
    for name, text in p["files"].items():
        parts += [f"**{name}**", "", "```text", text.rstrip("\n"), "```", ""]
    if p["picture"]:
        parts += ["**What your program should draw**", "", "![The drawing](turtlepreview)", ""]
    runs = p["inputs"][: p["runs"]]
    for i, inputs in enumerate(runs):
        output, written = transcript(program, inputs, p["files"], i)
        label = "Example run" if len(runs) == 1 else f"Example run {i + 1}"
        if output:
            parts += [f"**{label}**", "", "```text", output, "```", ""]
        for name, text in written.items():
            parts += [f"**{name} afterwards**" if name in p["files"] else f"**{name} afterwards (a new file)**",
                      "", "```text", text.rstrip("\n"), "```", ""]
    if p["indent"] == "student":
        parts += [unwrap(STUDENT_INDENT), ""]
    if p["note"]:
        parts += [unwrap(p["note"]), ""]
    if p["questions"]:
        # One quote box: a bare ">" line starts a new paragraph inside it.
        quote = ["> **Think about it** once it works. These are not marked."]
        for i, q in enumerate(p["questions"], 1):
            quote += [">", f"> **{i}.** {q}"]
        parts += quote + [""]
    return "\n".join(parts).rstrip() + "\n"


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def build(out, title, book_id, sections=None):
    """Write <out>/<section>/book.json, cNN.md, cNN.py, the root book.json and checks.json."""
    sections = SECTIONS if sections is None else sections
    root = {"name": title, "id": book_id, "children": []}
    checks = {}
    shared = {}
    for sec in sections:
        children = []
        for n, p in enumerate(sec["puzzles"], 1):
            pid = f"{sec['id']}-{n:02d}"
            write(os.path.join(out, sec["folder"], f"c{n:02d}.py"), p["py"])
            write(os.path.join(out, sec["folder"], f"c{n:02d}.md"), guide(p, n))
            child = {"id": pid, "name": f"{n}. {p['name']}", "guide": f"c{n:02d}.md", "py": f"c{n:02d}.py",
                     "typ": "parsons", "parsons": {"indent": p["indent"]}}
            extra = []
            for name, text in p["files"].items():
                if shared.setdefault((sec["folder"], name), text) != text:
                    raise SystemExit(f"{sec['folder']}/{name} has two different contents")
                write(os.path.join(out, sec["folder"], name), text)
                extra.append({"filename": name, "visible": True})
            if p["picture"]:
                # The turtle preview draws a test's solution file: this one is
                # the answer without its markers and distractors. Submit grades a
                # Parsons puzzle itself, so the test is never run.
                drawing = f"c{n:02d}_drawing.py"
                write(os.path.join(out, sec["folder"], drawing), answer_program(p["py"]))
                extra.append({"filename": drawing, "visible": False})
                child["tests"] = [{"in": [], "out": [{"typ": "t", "filename": drawing}]}]
            if extra:
                child["additionalFiles"] = extra
            children.append(child)
            checks[pid] = {"file": f"{sec['folder']}/c{n:02d}.py", "indent": p["indent"], "inputs": p["inputs"]}
            if p["files"]:
                checks[pid]["files"] = list(p["files"])
        write(os.path.join(out, sec["folder"], "book.json"),
              json.dumps({"name": sec["name"], "id": sec["id"], "children": children}, indent=2, ensure_ascii=False) + "\n")
        root["children"].append({"id": sec["id"], "name": sec["name"], "bookLink": f"./{sec['folder']}/book.json"})
    write(os.path.join(out, "book.json"), json.dumps(root, indent=2, ensure_ascii=False) + "\n")
    write(os.path.join(out, "checks.json"), json.dumps(checks, indent=2, ensure_ascii=False) + "\n")
    print(sum(len(s["puzzles"]) for s in sections), "puzzles in", len(sections), "sections")

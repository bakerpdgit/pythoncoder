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


def puzzle(sec, name, task, py, inputs=None, indent="given", note="", runs=1, intro=""):
    sec["puzzles"].append({
        "name": name, "task": textwrap.dedent(task).strip(), "py": textwrap.dedent(py).lstrip("\n"),
        "inputs": inputs or [[]], "indent": indent, "note": textwrap.dedent(note).strip(),
        "runs": runs, "intro": textwrap.dedent(intro).strip(),
    })


# ── Writing ─────────────────────────────────────────────────────────────────

MARKER = re.compile(r"^\s*#\s*(start|end)\b", re.I)
DISTRACTOR = re.compile(r"\s*#\s*distractor\s*$", re.I)


def answer_program(src):
    return "\n".join(l for l in src.split("\n") if not MARKER.match(l) and not DISTRACTOR.search(l)) + "\n"


def transcript(program, inputs):
    out = io.StringIO()
    feed = list(inputs)

    def fake_input(prompt=""):
        value = feed.pop(0)
        out.write(prompt + value + "\n")
        return value

    real = sys.stdout
    sys.stdout = out
    try:
        exec(compile(program, "answer.py", "exec"), {"input": fake_input, "__name__": "__main__"})
    finally:
        sys.stdout = real
    if feed:
        raise SystemExit("unused inputs: " + repr(feed))
    return out.getvalue().rstrip("\n")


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
    runs = p["inputs"][: p["runs"]]
    for i, inputs in enumerate(runs):
        label = "Example run" if len(runs) == 1 else f"Example run {i + 1}"
        parts += [f"**{label}**", "", "```text", transcript(program, inputs), "```", ""]
    if p["indent"] == "student":
        parts += [unwrap(STUDENT_INDENT), ""]
    if p["note"]:
        parts += [unwrap(p["note"]), ""]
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
    for sec in sections:
        children = []
        for n, p in enumerate(sec["puzzles"], 1):
            pid = f"{sec['id']}-{n:02d}"
            write(os.path.join(out, sec["folder"], f"c{n:02d}.py"), p["py"])
            write(os.path.join(out, sec["folder"], f"c{n:02d}.md"), guide(p, n))
            child = {"id": pid, "name": f"{n}. {p['name']}", "guide": f"c{n:02d}.md", "py": f"c{n:02d}.py",
                     "typ": "parsons", "parsons": {"indent": p["indent"]}}
            children.append(child)
            checks[pid] = {"file": f"{sec['folder']}/c{n:02d}.py", "indent": p["indent"], "inputs": p["inputs"]}
        write(os.path.join(out, sec["folder"], "book.json"),
              json.dumps({"name": sec["name"], "id": sec["id"], "children": children}, indent=2, ensure_ascii=False) + "\n")
        root["children"].append({"id": sec["id"], "name": sec["name"], "bookLink": f"./{sec['folder']}/book.json"})
    write(os.path.join(out, "book.json"), json.dumps(root, indent=2, ensure_ascii=False) + "\n")
    write(os.path.join(out, "checks.json"), json.dumps(checks, indent=2, ensure_ascii=False) + "\n")
    print(sum(len(s["puzzles"]) for s in sections), "puzzles in", len(sections), "sections")

"""Coder's autocomplete: Jedi asked about the editor's text.

Runs in the completion worker (and under native Python in the tests). The
editor's live text is passed with every request; the filesystem's other .py
files sit under PROJECT_ROOT so that `import helper` completes too.
"""

import json

import jedi

PROJECT_ROOT = '/project'
MAX_ITEMS = 200

_project = None


def _get_project(root):
    global _project
    if _project is None or str(_project.path) != root:
        _project = jedi.Project(root, added_sys_path=[root], smart_sys_path=False)
    return _project


def _first_paragraph(text):
    text = (text or '').strip()
    return text.split('\n\n', 1)[0].strip()


def _script(code, path, root):
    return jedi.Script(code, path=path, project=_get_project(root))


def complete(code, path, line, column, root=PROJECT_ROOT):
    """Completions at (line, column), 1-based line and 0-based column, as JSON."""
    try:
        script = _script(code, path, root)
        found = script.complete(line, column)
    except Exception:
        return '[]'
    items = []
    for c in found:
        name = c.name
        # How much of the name is already typed; private names only once the
        # student has started one with an underscore.
        typed = len(name) - len(c.complete or '')
        if name.startswith('_') and typed == 0:
            continue
        items.append({'name': name, 'kind': c.type, 'typed': typed})
        if len(items) >= MAX_ITEMS:
            break
    return json.dumps(items)


def describe(code, path, line, column, name, root=PROJECT_ROOT):
    """Signature and docstring of one completion, looked up when it is shown."""
    try:
        for c in _script(code, path, root).complete(line, column):
            if c.name == name:
                sigs = []
                try:
                    sigs = [s.to_string() for s in c.get_signatures()]
                except Exception:
                    pass
                doc = ''
                try:
                    doc = c.docstring(raw=True)
                except Exception:
                    pass
                return json.dumps({'detail': sigs[0] if sigs else c.description,
                                   'doc': _first_paragraph(doc)})
    except Exception:
        pass
    return 'null'


def signatures(code, path, line, column, root=PROJECT_ROOT):
    """The call being typed at (line, column): its signatures and which argument."""
    try:
        sigs = _script(code, path, root).get_signatures(line, column)
    except Exception:
        return 'null'
    if not sigs:
        return 'null'
    out = []
    for s in sigs[:4]:
        try:
            params = [p.to_string() for p in s.params]
        except Exception:
            params = []
        try:
            doc = _first_paragraph(s.docstring(raw=True))
        except Exception:
            doc = ''
        out.append({'label': s.to_string(), 'params': params, 'doc': doc})
    index = sigs[0].index
    return json.dumps({'signatures': out, 'param': -1 if index is None else index})

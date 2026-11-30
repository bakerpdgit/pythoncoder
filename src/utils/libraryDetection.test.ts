import { describe, expect, it } from 'vitest'

import { codeUsesMatplotlib, codeUsesPlotly, codeUsesPygame, codeUsesSeaborn, codeUsesTurtle, codeUsesTurtleKeyboard, detectPlottingLibs } from './codeAnalysis'
import { blankStringsAndComments, importsAnyOf } from './importGraph'
import { codeUsesP5, codeUsesTkinter, detectTurtle } from './tkinter'

// Every library a run has to prepare for is decided by reading the source
// before it starts. A form of import the detector misses starts the run without
// the library: `import random, turtle` pasted on the home page ended in
// "ModuleNotFoundError: No module named 'turtle'".

/** Every way of writing an import of `name` that Python accepts. */
const importForms = (name: string, attr = 'x'): string[] => [
  `import ${name}`,
  `import ${name} as lib`,
  `import random, ${name}`,
  `import random,${name}`,
  `import os, random, ${name} as lib`,
  `import ${name}, random`,
  `from ${name} import *`,
  `from ${name} import ${attr}`,
  `from ${name} import (\n    ${attr},\n)`,
  `import os; import ${name}`,
  `x = 1; from ${name} import *`,
  `if True: import ${name}`,
  `try:\n    import ${name}\nexcept ImportError:\n    pass`,
  `def main():\n    import ${name}\n`,
  `import os, \\\n    ${name}`,
  `﻿import ${name}`,
  ` import ${name}`,
  `import ${name}\r\nprint(1)\r\n`,
  `\t import\t${name}`,
]

const notImports = (name: string): string[] => [
  `# import ${name}`,
  `x = 1  # note: import ${name}`,
  `print("Step 2: import ${name}")`,
  `print('Step 2: import ${name}')`,
  `print(f"Step 2: import ${name}")`,
  `"""\nimport ${name}\n"""`,
  `'''Example:\n    import ${name}\n'''`,
  `s = "a \\" ; import ${name}"`,
  `print("${name}")`,
  `${name}_speed = 3`,
  `import ${name}s`,
  `import my${name}`,
  `from . import ${name}`,
  `from .${name} import x`,
  `from my${name} import x`,
]

describe('blankStringsAndComments', () => {
  it('reduces each string to "" and drops comments, keeping the lines', () => {
    expect(blankStringsAndComments('x = "a: import t"  # c\ny = 1')).toBe('x = ""  \ny = 1')
    expect(blankStringsAndComments(`s = r'\\'' + b"q" + f'{x}'`)).toBe(`s = r"" + b"" + f""`)
    expect(blankStringsAndComments('"""doc\nmore"""\nimport turtle')).toBe('""\n\nimport turtle')
    expect(blankStringsAndComments('a = "it\'s # not a comment"; b = 2')).toBe('a = ""; b = 2')
  })
  it('ends an unclosed one-quote string at its line, and a triple-quoted one at the end', () => {
    expect(blankStringsAndComments('x = "open\nimport turtle')).toBe('x = ""\nimport turtle')
    expect(blankStringsAndComments('x = """open\nimport turtle')).toBe('x = ""\n')
  })
  it('still finds code after a multi-line string', () => {
    expect(importsAnyOf('x = """a\nb"""; import turtle', ['turtle'])).toBe(true)
    expect(importsAnyOf('"""Draws a square."""\nimport turtle', ['turtle'])).toBe(true)
  })
})

describe('importsAnyOf', () => {
  it('finds a submodule import by its package', () => {
    expect(importsAnyOf('import matplotlib.pyplot as plt', ['matplotlib'])).toBe(true)
    expect(importsAnyOf('from matplotlib import pyplot', ['matplotlib'])).toBe(true)
    expect(importsAnyOf('import numpy as np, matplotlib.pyplot as plt', ['matplotlib'])).toBe(true)
    expect(importsAnyOf('import tkinter.messagebox as mb', ['tkinter'])).toBe(true)
    expect(importsAnyOf('import plotly.express as px', ['plotly'])).toBe(true)
  })
})

const detectors: Array<[string, (source: string) => boolean, string]> = [
  ['turtle', codeUsesTurtle, 'Turtle'],
  ['pygame', codeUsesPygame, 'display'],
  ['tkinter', codeUsesTkinter, 'ttk'],
  ['Tkinter', codeUsesTkinter, 'Tk'],
  ['p5', codeUsesP5, 'run'],
  ['pyp5js', codeUsesP5, 'run'],
  ['p5', codeUsesTkinter, 'run'],
  ['matplotlib', codeUsesMatplotlib, 'pyplot'],
  ['pylab', codeUsesMatplotlib, 'plot'],
  ['seaborn', codeUsesSeaborn, 'histplot'],
  ['plotly', codeUsesPlotly, 'express'],
]

describe.each(detectors)('detecting %s', (name, detect, attr) => {
  it.each(importForms(name, attr))('sees %j', source => {
    expect(detect(source)).toBe(true)
  })
  it.each(notImports(name))('ignores %j', source => {
    expect(detect(source)).toBe(false)
  })
})

describe('the case that was reported', () => {
  const program = 'import random, turtle\nt = turtle.Turtle()\nt.forward(100)\nturtle.done()\n'
  it('is a turtle program, in the open file and through an imported module', () => {
    expect(codeUsesTurtle(program)).toBe(true)
    expect(detectTurtle(program, [])).toBe(true)
    const file = { path: '/drawing.py', content: new TextEncoder().encode(program).buffer as ArrayBuffer }
    expect(detectTurtle('import drawing', [file])).toBe(true)
  })
  it('still spots key handlers', () => {
    expect(codeUsesTurtleKeyboard('import random, turtle\nturtle.onkey(f, "Up")\nturtle.listen()')).toBe(true)
  })
  it('sets matplotlib for a seaborn program imported alongside others', () => {
    expect(detectPlottingLibs('import pandas as pd, seaborn as sns', [])).toEqual({ matplotlib: true, plotly: false, seaborn: true })
  })
})

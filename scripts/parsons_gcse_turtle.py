"""A stand-in for the PLS turtle, for checking the Parsons GCSE books under native Python.

It draws nothing. It works out *what* would be drawn: every line segment (with
its colour and width) and every filled shape (with its fill colour). drawing()
gives them as a sorted list, so two programs whose pictures are the same give
the same list, whatever order they drew them in and however their pen colour,
speed or visibility calls were arranged around the drawing.

Used by scripts/parsons_gcse_common.py (to write the guides) and by
src/utils/parsonsGcseBooks.test.ts (to prove each puzzle has one answer).
"""
import math

_items = set()
_mode = ["standard"]


def _r(value):
    value = round(value, 1)
    return 0.0 if value == 0 else value


def _point(x, y):
    return (_r(x), _r(y))


class Turtle:
    def __init__(self):
        self._x = 0.0
        self._y = 0.0
        self._heading = 90.0 if _mode[0] == "logo" else 0.0
        self._down = True
        self._colour = "black"
        self._fill = "black"
        self._width = 1
        self._polygon = None

    # movement
    def _go(self, x, y):
        if self._down:
            a, b = _point(self._x, self._y), _point(x, y)
            if a != b:
                _items.add(("line", self._colour, self._width) + tuple(sorted([a, b])))
        self._x, self._y = x, y
        if self._polygon is not None:
            self._polygon.append(_point(x, y))

    def forward(self, steps):
        angle = math.radians(self._heading)
        self._go(self._x + steps * math.cos(angle), self._y + steps * math.sin(angle))

    def back(self, steps):
        self.forward(-steps)

    def left(self, degrees):
        self._heading = (self._heading + degrees) % 360

    def right(self, degrees):
        self.left(-degrees)

    def setheading(self, degrees):
        self._heading = (90 - degrees if _mode[0] == "logo" else degrees) % 360

    def setposition(self, x, y):
        self._go(x, y)

    def home(self):
        self._go(0.0, 0.0)
        self._heading = 90.0 if _mode[0] == "logo" else 0.0

    def reset(self):
        _items.clear()
        self.__init__()

    def circle(self, radius, extent=360):
        steps = max(4, int(abs(extent) / 6))
        turn = extent / steps
        chord = 2 * radius * math.sin(math.radians(turn) / 2)
        if radius < 0:
            chord, turn = -chord, -turn
        self.left(turn / 2)
        for count in range(steps):
            self.forward(chord)
            self.left(turn)
        self.left(-turn / 2)

    # pen and fill
    def penup(self):
        self._down = False

    def pendown(self):
        self._down = True

    def pensize(self, width):
        self._width = width

    def pencolor(self, colour):
        self._colour = colour

    def fillcolor(self, colour):
        self._fill = colour

    def begin_fill(self):
        self._polygon = [_point(self._x, self._y)]

    def end_fill(self):
        if self._polygon and len(set(self._polygon)) > 2:
            _items.add(("fill", self._fill) + tuple(sorted(set(self._polygon))))
        self._polygon = None

    # nothing to draw
    def speed(self, value):
        pass

    def hideturtle(self):
        pass

    def showturtle(self):
        pass


class _Screen:
    def setup(self, width, height):
        pass


def Screen():
    return _Screen()


def mode(kind):
    _mode[0] = kind


def screensize(width, height):
    pass


def done():
    pass


def clear_drawing():
    _items.clear()
    _mode[0] = "standard"


def drawing():
    return sorted(_items, key=repr)

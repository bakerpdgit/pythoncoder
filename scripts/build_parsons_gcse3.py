"""Generate the Parsons GCSE 3 learning book (python scripts/build_parsons_gcse3.py ParsonsGCSE3).

Libraries (math, random, time, turtle) and files. Writes ParsonsGCSE3/<section>/
book.json, cNN.md, cNN.py, data files, the root book.json and checks.json.
Each guide's example run comes from running the answer (random seeded, no
waiting, the stand-in turtle); a turtle puzzle's guide shows Coder's own
drawing of the answer.

Random numbers: the checker seeds random the same way for every arrangement,
so swapping two independent randint() lines *looks* different to it while
being just as correct. Lines like that are kept fixed by hand.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parsons_gcse_common import HOW_TO, STUDENT_INDENT, build, puzzle, section  # noqa: E402,F401

OUT = sys.argv[1]

RANDOM_NOTE = """
    > Your numbers will be different each time: they are random.
    """

# ── 1. math ─────────────────────────────────────────────────────────────────
s = section("01_math", "pg3-math", "1. The math library")

puzzle(s, "Tins of paint", """
    A **library** is a collection of ready-made subprograms. `import math`
    makes the `math` library's subprograms available as `math.<name>`.

    One tin of paint covers 12 square metres. You cannot buy part of a tin, so
    the number of tins is rounded **up**. `math.ceil(x)` rounds up to a whole
    number.

    **Work out how many tins are needed to paint a wall.**
    """, """
    import math
    COVERAGE = 12
    width = float(input("Wall width in metres: "))
    height = float(input("Wall height in metres: "))
    # start
    area = width * height
    tins = math.ceil(area / COVERAGE)
    print("You need " + str(tins) + " tins")
    tins = math.floor(area / COVERAGE) #distractor
    tins = round(area / COVERAGE) #distractor
    # end
    """, inputs=[["5", "2.5"], ["4", "3"], ["6", "2.8"]], intro=HOW_TO,
    note="""
    > **The PLS math library:** `math.ceil(x)` rounds up, `math.floor(x)`
    > rounds down, `math.sqrt(x)` is the square root, and `math.pi` is π.
    """)

puzzle(s, "Packing eggs", """
    Eggs are packed in boxes of 6. `math.floor(x)` rounds **down**, which
    gives the number of full boxes. The eggs left over are the remainder.

    **Work out how many full boxes there are and how many eggs are left
    over.**
    """, """
    import math
    eggs = int(input("How many eggs? "))
    # start
    boxes = math.floor(eggs / 6)
    left = eggs - boxes * 6
    print(str(boxes) + " full boxes and " + str(left) + " left over")
    boxes = math.ceil(eggs / 6) #distractor
    # end
    """, inputs=[["20"], ["18"], ["5"]], runs=2)

puzzle(s, "Circles", """
    **Work out the area and circumference of a circle, to 2 decimal
    places.** The area is π r² and the circumference is 2 π r.
    """, """
    import math
    radius = float(input("Radius: "))
    # start
    area = math.pi * radius ** 2
    print("Area: {:.2f}".format(area))
    # end
    # start
    circumference = 2 * math.pi * radius
    print("Circumference: {:.2f}".format(circumference))
    circumference = math.pi * radius * radius #distractor
    # end
    """, inputs=[["3"], ["0.5"]])

puzzle(s, "Pythagoras", """
    In a right-angled triangle, the longest side (the hypotenuse) is the
    square root of the sum of the squares of the other two sides.

    **Work out the hypotenuse, rounded to 1 decimal place.**
    """, """
    import math
    a = float(input("First short side: "))
    b = float(input("Second short side: "))
    # start
    total = a ** 2 + b ** 2
    hypotenuse = math.sqrt(total)
    print("Hypotenuse: " + str(round(hypotenuse, 1)))
    hypotenuse = math.sqrt(a) + math.sqrt(b) #distractor
    hypotenuse = total ** 2 #distractor
    # end
    """, inputs=[["3", "4"], ["5", "7"]])

puzzle(s, "Minibuses", """
    Each minibus seats 16 people and costs £95 for the day.

    **Work out how many minibuses a trip needs and what they cost. Then say
    how many empty seats there will be.**
    """, """
    import math
    SEATS = 16
    COST = 95
    people = int(input("How many people are going? "))
    # start
    buses = math.ceil(people / SEATS)
    empty = buses * SEATS - people
    buses = math.floor(people / SEATS) + 1 #distractor
    # end
    print(str(buses) + " minibuses cost £" + str(buses * COST))
    print(str(empty) + " empty seats")
    """, inputs=[["40"], ["32"], ["1"]], runs=2)

# ── 2. random ───────────────────────────────────────────────────────────────
s = section("02_random", "pg3-random", "2. The random library")

puzzle(s, "Rolling two dice", """
    `random.randint(a, b)` gives a random whole number from `a` to `b`,
    including both.

    **Roll two dice. Say `Double!` if they match (even a double six), `High
    score!` if they add up to 10 or more, and otherwise just the total.**
    """, """
    import random
    die1 = random.randint(1, 6)
    die2 = random.randint(1, 6)
    print("You rolled " + str(die1) + " and " + str(die2))
    total = die1 + die2
    # start
    if die1 == die2:
        print("Double!")
    elif total >= 10:
        print("High score!")
    else:
        print("Total: " + str(total))
    elif total > 10: #distractor
    # end
    """, inputs=[[], [], [], [], [], [], [], [], [], [], [], []], runs=1, indent="student",
    note=RANDOM_NOTE)

puzzle(s, "Tossing a coin", """
    `random.random()` gives a random number from 0 up to (but not including)
    1. It is less than 0.5 half of the time, which makes it a fair coin.

    **Toss a coin ten times. After each toss, print the result and how many
    heads there have been so far.**
    """, """
    import random
    heads = 0
    # start
    for toss in range(10):
        if random.random() < 0.5:
            result = "Heads"
        else:
            result = "Tails"
        if result == "Heads":
            heads = heads + 1
        print(result + ", heads so far: " + str(heads))
    if random.random() > 1: #distractor
    # end
    """, indent="student", inputs=[[], [], []], note=RANDOM_NOTE)

puzzle(s, "Guess my number", """
    The computer picks a secret number from 1 to 20. **Keep asking for
    guesses, saying `Higher` or `Lower`, until the user guesses it.** The
    counting and asking lines are already in place.
    """, """
    import random
    secret = random.randint(1, 20)
    guesses = 1
    guess = int(input("Guess 1: "))
    # start
    while guess != secret:
        if guess < secret:
            print("Higher")
        else:
            print("Lower")
    while guess == secret: #distractor
        elif guess == secret: #distractor
    # end
        guesses = guesses + 1
        guess = int(input("Guess " + str(guesses) + ": "))
    print("Correct in " + str(guesses) + " guesses")
    """, indent="student", inputs=[["10", "18", "14"], ["5", "2"], ["17"]], note=RANDOM_NOTE)

puzzle(s, "Team captain", """
    `random.randint(0, len(names) - 1)` is a random index into the list, so
    `names[index]` is a random name.

    **Pick a random captain for the team.**
    """, """
    import random
    names = ["Asha", "Ben", "Chloe", "Dan", "Eve", "Femi"]
    # start
    index = random.randint(0, len(names) - 1)
    captain = names[index]
    print("The captain is " + captain)
    index = random.randint(1, len(names)) #distractor
    # end
    """, inputs=[[], [], [], []], note=RANDOM_NOTE + """
    > `random.randint(1, len(names))` could pick 6, which is past the end of
    > the list. The list's last index is `len(names) - 1`.
    """)

puzzle(s, "Counting rolls", """
    A **simulation** repeats a random event many times and counts the results.
    `counts[0]` counts the ones, `counts[1]` the twos, and so on.

    **Roll a die 60 times and print how often each number came up.**
    """, """
    import random
    counts = [0, 0, 0, 0, 0, 0]
    # start
    for roll in range(60):
        number = random.randint(1, 6)
        counts[number - 1] = counts[number - 1] + 1
    for face in range(6):
        print(str(face + 1) + ": " + str(counts[face]))
        counts[number] = counts[number] + 1 #distractor
    # end
    """, indent="student", inputs=[[], []], note=RANDOM_NOTE)

# ── 3. time ─────────────────────────────────────────────────────────────────
s = section("03_time", "pg3-time", "3. The time library")

puzzle(s, "Countdown", """
    `time.sleep(seconds)` pauses the program for that many seconds.

    **Count down from 5 to 1, waiting one second after each number, then
    print `Lift off!`**
    """, """
    import time
    # start
    for number in range(5, 0, -1):
        print(number)
        time.sleep(1)
    print("Lift off!")
    for number in range(5, 0): #distractor
    time.sleep(5) #distractor
    # end
    """)

puzzle(s, "Traffic lights", """
    **Show one cycle of a traffic light.** Each light is printed, then the
    program waits: 3 seconds on red, 1 on red and amber, 3 on green and 1 on
    amber.
    """, """
    import time
    # start
    print("Red")
    time.sleep(3)
    print("Red and amber")
    time.sleep(1)
    print("Green")
    time.sleep(3)
    print("Amber")
    time.sleep(1)
    # end
    print("Red")
    """)

puzzle(s, "Typewriter", """
    **Print a sentence one word at a time, with half a second's pause before
    each word.**
    """, """
    import time
    sentence = input("Enter a sentence: ")
    # start
    words = sentence.split(" ")
    for word in words:
        time.sleep(0.5)
        print(word)
    time.sleep(len(words)) #distractor
    # end
    """, inputs=[["Programming is fun"]])

# ── 4. turtle ───────────────────────────────────────────────────────────────
s = section("04_turtle", "pg3-turtle", "4. Turtle graphics")

TURTLE_NOTE = """
    > `turtle.Turtle()` makes a turtle, and the program draws with it. It
    > starts in the middle of the window facing right. `turtle.done()` keeps
    > the window open at the end. Press **Run** to see your arrangement draw.
    """

puzzle(s, "A triangle", """
    **Draw an equilateral triangle with sides of 100.** A full turn is 360
    degrees, so at each corner the turtle turns 360 / 3 = 120 degrees.
    """, """
    import turtle
    pen = turtle.Turtle()
    # start
    for side in range(3):
        pen.forward(100)
        pen.left(120)
        pen.right(120) #distractor
        pen.left(60) #distractor
    # end
    turtle.done()
    """, picture=True, note=TURTLE_NOTE)

puzzle(s, "A square and a triangle", """
    **Draw a blue square with sides of 100, then a red triangle with sides of
    150, both starting from the same corner.**
    """, """
    import turtle
    pen = turtle.Turtle()
    # start
    pen.pencolor("blue")
    for side in range(4):
        pen.forward(100)
        pen.left(90)
    pen.pencolor("red")
    for side in range(3):
        pen.forward(150)
        pen.left(120)
        pen.left(60) #distractor
    # end
    turtle.done()
    """, picture=True)

puzzle(s, "Any polygon", """
    **Ask how many sides, then draw that regular polygon with sides of 60.**
    Each turn is 360 divided by the number of sides.
    """, """
    import turtle
    pen = turtle.Turtle()
    # start
    sides = int(input("How many sides? "))
    angle = 360 / sides
    for side in range(sides):
        pen.forward(60)
        pen.left(angle)
    angle = 180 / sides #distractor
    # end
    turtle.done()
    """, inputs=[["5"], ["8"]], picture=True)

puzzle(s, "A row of squares", """
    `penup()` lifts the pen so the turtle moves without drawing, and
    `setposition(x, y)` moves it to a point. (0, 0) is the middle of the window.

    **Draw three squares of side 50 in a row, starting at x = -150, -25 and
    100.** Use the procedure `square`, which draws one square with its corner
    at (x, 0).
    """, """
    import turtle
    pen = turtle.Turtle()
    # start
    def square(x):
        pen.penup()
        pen.setposition(x, 0)
        pen.pendown()
        for side in range(4):
            pen.forward(50)
            pen.left(90)
        pen.setposition(0, x) #distractor
    # end
    square(-150)
    square(-25)
    square(100)
    turtle.done()
    """, picture=True)

puzzle(s, "Filled shapes", """
    To fill a shape, call `begin_fill()` before drawing it and `end_fill()`
    after. `fillcolor()` chooses the colour. `circle(r)` draws a circle of
    radius `r`, with its centre `r` to the turtle's left.

    **Draw a yellow-filled circle, then an orange-filled square beside it.**
    """, """
    import turtle
    pen = turtle.Turtle()
    pen.fillcolor("yellow")
    # start
    pen.begin_fill()
    pen.circle(50)
    pen.end_fill()
    # end
    pen.penup()
    pen.setposition(100, 0)
    pen.pendown()
    pen.fillcolor("orange")
    # start
    pen.begin_fill()
    for side in range(4):
        pen.forward(80)
        pen.left(90)
    pen.end_fill()
    # end
    turtle.done()
    """, picture=True)

puzzle(s, "A rainbow", """
    `circle(r, 180)` draws half a circle. `setheading(90)` points the turtle
    straight up before each arc, and `pensize()` makes a thick pen.

    **Draw a rainbow of four arcs, from radius 150 down to 90.** Each arc
    starts at (r, 0) and curves over to (-r, 0). Getting to the start of each
    arc must not draw anything.
    """, """
    import turtle
    pen = turtle.Turtle()
    pen.pensize(15)
    colours = ["red", "orange", "yellow", "green"]
    for index in range(4):
        radius = 150 - index * 20
        pen.pencolor(colours[index])
    # start
        pen.penup()
        pen.setposition(radius, 0)
        pen.pendown()
        pen.setposition(0, radius) #distractor
    # end
        pen.setheading(90)
    # start
        pen.circle(radius, 180)
        pen.circle(radius) #distractor
    # end
    turtle.done()
    """, picture=True)

puzzle(s, "A star", """
    `turtle.Screen()` gives the window, and `setup(width, height)` sets its
    size.

    **Draw a five-pointed star with lines of 200.** At each point the turtle
    turns right by 144 degrees.
    """, """
    import turtle
    screen = turtle.Screen()
    screen.setup(400, 400)
    pen = turtle.Turtle()
    pen.penup()
    pen.setposition(-100, 0)
    pen.pendown()
    # start
    for point in range(5):
        pen.forward(200)
        pen.right(144)
        pen.right(72) #distractor
        pen.forward(144) #distractor
    # end
    turtle.done()
    """, picture=True)

# ── 5. Reading files ────────────────────────────────────────────────────────
s = section("05_reading_files", "pg3-read", "5. Reading files")

NAMES = """
    Ayesha
    Bilal
    Chen
    Dafydd
    """

SCORES = """
    Ayesha,17
    Bilal,12
    Chen,20
    Dafydd,9
    Ellie,15
    """

puzzle(s, "Reading every line", r"""
    `open(filename, "r")` opens a file for reading. `for line in file:` reads
    it one line at a time. Each line ends with a new line character, `"\n"`,
    which `line.strip()` takes off. Close the file when you have finished
    with it.

    **Print every name in `names.txt`, numbered from 1.**
    """, r"""
    file = open("names.txt", "r")
    count = 0
    # start
    for line in file:
        count = count + 1
        print(str(count) + ". " + line.strip())
    file.close()
        print(str(count) + ". " + line) #distractor
    # end
    """, files={"names.txt": NAMES},
    note="""
    > The data files are in the file browser beside the puzzle, so you can
    > open them to see what the program reads.
    """)

puzzle(s, "Adding up scores", """
    Each line of `scores.txt` is a **record**: a name and a score, separated
    by a comma. `.split(",")` turns the line into a list of its two fields.

    **Print the total and the average of the scores.**
    """, """
    file = open("scores.txt", "r")
    total = 0
    count = 0
    # start
    for line in file:
        fields = line.strip().split(",")
        total = total + int(fields[1])
        total = total + fields[1] #distractor
    # end
        count = count + 1
    file.close()
    print("Total: " + str(total))
    print("Average: {:.1f}".format(total / count))
    """, files={"scores.txt": SCORES})

puzzle(s, "One line at a time", """
    `file.readline()` reads the next line. At the end of the file it gives
    back the empty string `""`, which is what stops this loop.

    **Print the name from each line, in capitals.**
    """, """
    file = open("scores.txt", "r")
    # start
    line = file.readline()
    while line != "":
        print(line.split(",")[0].upper())
        line = file.readline()
    file.close()
    while line == "": #distractor
    # end
    """, indent="student", files={"scores.txt": SCORES})

puzzle(s, "All the lines at once", """
    `file.readlines()` reads the whole file into a **list** of lines.

    **Say how many players there are, and who is first and last in the
    file.**
    """, """
    file = open("scores.txt", "r")
    lines = file.readlines()
    file.close()
    print(str(len(lines)) + " players")
    # start
    first = lines[0].split(",")
    print("First: " + first[0])
    first = lines[1].split(",") #distractor
    # end
    # start
    last = lines[len(lines) - 1].split(",")
    print("Last: " + last[0])
    last = lines[len(lines)].split(",") #distractor
    # end
    """, files={"scores.txt": SCORES})

puzzle(s, "The top scorer", """
    **Read every record into a two-dimensional list, then find the player
    with the highest score.** Each record is stored as `[name, score]`, with
    the score as an integer.
    """, """
    players = []
    file = open("scores.txt", "r")
    # start
    for line in file:
        fields = line.strip().split(",")
        players.append([fields[0], int(fields[1])])
    file.close()
    # end
    best = 0
    # start
    for index in range(1, len(players)):
        if players[index][1] > players[best][1]:
            best = index
    print("Top scorer: " + players[best][0] + " with " + str(players[best][1]))
        if players[index][1] > best: #distractor
    # end
    """, indent="student", files={"scores.txt": SCORES})

puzzle(s, "Looking someone up", """
    **Search `scores.txt` for a name and print that player's score, or say
    they are not there.** `score` stays empty if the name is never found.
    """, """
    target = input("Whose score? ")
    score = ""
    file = open("scores.txt", "r")
    # start
    for line in file:
        fields = line.strip().split(",")
        if fields[0] == target:
            score = fields[1]
    file.close()
        if fields[1] == target: #distractor
    # end
    # start
    if score == "":
        print(target + " is not in the file")
    else:
        print(target + " scored " + score)
    # end
    """, indent="student", files={"scores.txt": SCORES}, inputs=[["Chen"], ["Zara"], ["Ayesha"]], runs=2)

# ── 6. Writing files ────────────────────────────────────────────────────────
s = section("06_writing_files", "pg3-write", "6. Writing files")

LOG = """
    Monday: 3.2 km
    Tuesday: 5.0 km
    """

puzzle(s, "Saving a shopping list", r"""
    `open(filename, "w")` opens a file for **writing**. If the file is already
    there, it is emptied first. `file.write(text)` writes a string. It does not
    start a new line by itself, so add `"\n"` to the end of each line.

    **Save the shopping list to `shopping.txt`, one item per line.**
    """, r"""
    items = ["eggs", "milk", "bread", "apples"]
    # start
    file = open("shopping.txt", "w")
    for item in items:
        file.write(item + "\n")
    file.close()
        file.write(item) #distractor
    file.write(items) #distractor
    # end
    print("Saved " + str(len(items)) + " items")
    """,
    note="""
    > After you press **Run**, `shopping.txt` appears in the file browser.
    > Open it to check what was written.
    """)

puzzle(s, "A running log", r"""
    `open(filename, "a")` opens a file for **appending**: what is written goes
    on the end, after what is already there.

    **Add today's run to the end of `log.txt`.**
    """, r"""
    day = input("Day: ")
    distance = float(input("Distance in km: "))
    line = day + ": " + "{:.1f}".format(distance) + " km\n"
    # start
    file = open("log.txt", "a")
    file.write(line)
    file.close()
    file = open("log.txt", "w") #distractor
    # end
    print("Logged")
    """, files={"log.txt": LOG}, inputs=[["Wednesday", "4.5"]],
    note="""
    > Every time you run the program it adds another line to `log.txt`. The
    > same program opening the file with `"w"` would wipe out the earlier days.
    """)

puzzle(s, "Writing all the lines", r"""
    `file.writelines(list)` writes every string in a list. Like `write`, it
    adds no new lines of its own.

    **Ask for three names, then save them to `team.txt` with `writelines`.**
    """, r"""
    lines = []
    # start
    for count in range(3):
        name = input("Name: ")
        lines.append(name + "\n")
        lines.append(name) #distractor
    # end
    file = open("team.txt", "w")
    # start
    file.writelines(lines)
    file.close()
    file.write(lines) #distractor
    # end
    """, inputs=[["Kai", "Lola", "Mo"]], indent="student")

puzzle(s, "Passes only", r"""
    **Copy the records of the players who scored 12 or more from
    `scores.txt` into a new file, `passed.txt`.** Two files are open at once:
    one to read from and one to write to.
    """, r"""
    source = open("scores.txt", "r")
    target = open("passed.txt", "w")
    # start
    for line in source:
        fields = line.strip().split(",")
        if int(fields[1]) >= 12:
            target.write(line)
        if fields[1] >= 12: #distractor
    # end
    source.close()
    target.close()
    """, indent="student", files={"scores.txt": SCORES})

puzzle(s, "A high-score table", r"""
    `highscores.txt` holds the top scores, highest first. **Read them into a
    list, insert a new score in the right place, and write the table back.**

    There are three blocks: reading, inserting and writing.
    """, r"""
    newScore = int(input("New score: "))
    scores = []
    file = open("highscores.txt", "r")
    # start
    for line in file:
        scores.append(int(line.strip()))
    file.close()
    # end
    index = 0
    # start
    while index < len(scores) and scores[index] >= newScore:
        index = index + 1
    scores.insert(index, newScore)
    while index < len(scores) and scores[index] <= newScore: #distractor
    # end
    file = open("highscores.txt", "w")
    # start
    for score in scores:
        file.write(str(score) + "\n")
    file.close()
        file.write(score + "\n") #distractor
    # end
    print("Position " + str(index + 1))
    """, indent="student", files={"highscores.txt": "950\n800\n620\n400\n"}, inputs=[["700"], ["990"], ["100"]])


build(OUT, "Parsons GCSE 3", "parsons-gcse-3")

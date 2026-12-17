"""Generate the Parsons GCSE 1 learning book (python scripts/build_parsons_gcse1.py ParsonsGCSE1).

Writes ParsonsGCSE1/<section>/book.json, cNN.md, cNN.py, the root book.json and
checks.json. Each guide's example run comes from running the answer.
"""
import io
import json
import os
import re
import sys
import textwrap

OUT = sys.argv[1]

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


# ── 1. Sequencing ───────────────────────────────────────────────────────────
s = section("01_sequencing", "pg1-seq", "1. Sequencing")

puzzle(s, "Old MacDonald", """
    A program runs its lines one after another, from top to bottom. That is
    **sequence**.

    **Put the lines in order to print the first four lines of the song.**
    """, """
    print("Old MacDonald had a farm")
    print("E-I-E-I-O")
    print("And on that farm he had a cow")
    print("E-I-E-I-O")
    """, intro=HOW_TO)

puzzle(s, "Polygons", """
    **Print the names of the polygons with 3 to 7 sides, fewest sides first.**

    One of the lines does not belong. It is a *distractor*, so hide it with
    the eye button.
    """, """
    print("triangle")
    print("quadrilateral")
    print("pentagon")
    print("hexagon")
    print("heptagon")
    print("circle") #distractor
    """)

puzzle(s, "Countdown", """
    **Count down 3, 2, 1 and then print `Blast off!`**

    The variable `counter` holds the number. `counter = counter - 1` works out
    `counter - 1` and stores the answer back in `counter`.
    """, """
    counter = 3
    print(counter)
    counter = counter - 1
    print(counter)
    counter = counter - 1
    print(counter)
    print("Blast off!")
    counter = counter + 1 #distractor
    """)

puzzle(s, "Swapping two values", """
    The program reads two words. **Swap them over** so that `first` holds the
    second word and `second` holds the first.

    A variable holds one value at a time. Copy one value into `temp` before
    overwriting it, or it is lost.
    """, """
    first = input("Enter the first word: ")
    second = input("Enter the second word: ")
    # start
    temp = first
    first = second
    second = temp
    second = first #distractor
    # end
    print("first is now " + first)
    print("second is now " + second)
    """, inputs=[["cat", "dog"], ["up", "down"]],
    note="""
    > **Fixed lines.** The `input` and `print` lines have no handle. They are
    > already in place, and only the three lines between them move.
    """)

puzzle(s, "Fencing a garden", """
    A square garden has sides of 6 metres. Fencing costs £12 per metre.
    **Work out the length of fence needed (the perimeter), then its cost, and
    print the cost.**
    """, """
    side = 6
    perimeter = side * 4
    cost = perimeter * 12
    print(cost)
    cost = side * 12 #distractor
    """)

# ── 2. Data types and operators ─────────────────────────────────────────────
s = section("02_data_types", "pg1-data", "2. Data types and operators")

puzzle(s, "Next year's age", """
    `input()` always gives back a **string** (text), even when a number is typed.
    `int()` converts it to an **integer** so you can do arithmetic, and `str()`
    turns a number back into a string so you can join it onto other text with
    `+`.

    **Ask for the user's age and tell them how old they will be next year.**
    """, """
    age = int(input("How old are you? "))
    age = age + 1
    print("Next year you will be " + str(age))
    age = input("How old are you? ") #distractor
    print("Next year you will be " + age) #distractor
    """, inputs=[["14"], ["9"]],
    note="""
    > **PLS data types:** `int` (whole numbers), `float` (real numbers), `str`
    > (text) and `bool` (`True` / `False`). Convert between them with `int()`,
    > `float()`, `str()` and `bool()`.
    """)

puzzle(s, "Sharing the cost", """
    **Work out how much each item costs, rounded to 2 decimal places.**

    The total is a real number, so it needs `float()`. The number of items is a
    whole number, so it needs `int()`. `round(x, 2)` rounds `x` to 2 decimal
    places.
    """, """
    total = input("Total cost in pounds: ")
    items = input("Number of items: ")
    # start
    each = float(total) / int(items)
    each = round(each, 2)
    print("Each item costs £" + str(each))
    each = total / items #distractor
    print("Each item costs £" + each) #distractor
    # end
    """, inputs=[["10", "3"], ["7.5", "2"]])

puzzle(s, "Adding VAT", """
    A **constant** is a value that does not change while the program runs. The
    PLS writes constant names in CAPITALS.

    **Add VAT at 20% to a price and round the total to 2 decimal places.**
    """, """
    VAT_RATE = 0.2
    price = float(input("Price before VAT: "))
    # start
    vat = price * VAT_RATE
    total = price + vat
    total = round(total, 2)
    total = price * VAT_RATE #distractor
    # end
    print("Total to pay: £" + str(total))
    """, inputs=[["12.99"], ["50"]])

puzzle(s, "Hours, minutes and seconds", """
    `//` is **integer division**: the whole number of times one number goes
    into another (`3725 // 3600` is `1`). `%` is **modulus**: the remainder
    left over (`3725 % 3600` is `125`).

    **Turn a number of seconds into hours, minutes and seconds.**
    """, """
    seconds = int(input("Enter a number of seconds: "))
    # start
    hours = seconds // 3600
    seconds = seconds % 3600
    minutes = seconds // 60
    seconds = seconds % 60
    hours = seconds / 3600 #distractor
    # end
    print(str(hours) + "h " + str(minutes) + "m " + str(seconds) + "s")
    """, inputs=[["3725"], ["59"], ["7200"]],
    note="""
    > **PLS arithmetic operators:** `+` `-` `*` `/` (always gives a float)
    > `//` (integer division) `%` (modulus) `**` (to the power of).
    """)

puzzle(s, "Round the clock", """
    A clock face shows the hours 1 to 12. After 12 o'clock comes 1 o'clock.

    **Work out what time it will be a given number of hours later.**

    Taking 1 off first makes the hours run 0 to 11, which is what `% 12` gives.
    Adding the 1 back afterwards makes them run 1 to 12 again.
    """, """
    hour = int(input("What hour is it now (1-12)? "))
    add = int(input("How many hours later? "))
    # start
    hour = hour + add
    hour = (hour - 1) % 12
    hour = hour + 1
    hour = hour % 12 #distractor
    # end
    print("It will be " + str(hour) + " o'clock")
    """, inputs=[["11", "1"], ["9", "5"], ["3", "24"]], runs=2)

puzzle(s, "Compound interest", """
    Savings earn 5% interest each year, and the interest is added on each time.
    After `years` years the savings have been multiplied by `1.05 ** years`.
    `**` means "to the power of".

    **Work out the savings after a number of years, rounded to the nearest
    penny.**
    """, """
    RATE = 0.05
    savings = float(input("How much do you save? "))
    years = int(input("For how many years? "))
    # start
    growth = (1 + RATE) ** years
    savings = savings * growth
    savings = round(savings, 2)
    growth = (1 + RATE) * years #distractor
    # end
    print("You will have £" + str(savings))
    """, inputs=[["100", "3"], ["250", "10"]])

puzzle(s, "Allowed on the ride?", """
    A comparison such as `age >= 8` gives a **Boolean** value, `True` or
    `False`, and you can store it in a variable.

    Riders must be **8 or older and at least 120 cm tall**. Each block below
    has one correct line and one distractor. **Hide the wrong one in each.**
    """, """
    age = int(input("How old are you? "))
    # start
    oldEnough = age >= 8
    oldEnough = age > 8 #distractor
    # end
    height = int(input("How tall are you in cm? "))
    # start
    tallEnough = height >= 120
    tallEnough = height <= 120 #distractor
    # end
    # start
    canRide = oldEnough and tallEnough
    canRide = oldEnough or tallEnough #distractor
    # end
    print("Allowed on the ride: " + str(canRide))
    """, inputs=[["8", "130"], ["10", "110"], ["12", "120"], ["7", "150"]], runs=2,
    note="""
    > **PLS relational operators:** `==` `!=` `>` `>=` `<` `<=`.
    > **Logical operators:** `and` (both must be true), `or` (either may be
    > true), `not` (turns `True` into `False` and back).
    """)

# ── 3. Strings ──────────────────────────────────────────────────────────────
s = section("03_strings", "pg1-str", "3. Strings")

puzzle(s, "Usernames", """
    Characters in a string are numbered from **0**. A **slice**
    `name[0:3]` gives the characters from position 0 up to *but not including*
    position 3, so the first three. `len(name)` gives the number of characters.

    **Make a username from the first three letters of the first name, the first
    three letters of the surname, and the number of letters in the surname.**
    """, """
    firstName = input("Enter your first name: ")
    surname = input("Enter your surname: ")
    # start
    username = firstName[0:3] + surname[0:3]
    username = username + str(len(surname))
    username = firstName[1:3] + surname[1:3] #distractor
    username = username + len(surname) #distractor
    # end
    print("Your username is " + username.lower())
    """, inputs=[["Ada", "Lovelace"], ["Alan", "Turing"]])

puzzle(s, "Tidy a postcode", """
    String methods give back a *new* string, so store the result:
    `postcode = postcode.upper()`.

    **Tidy up a postcode.** Each block has one correct line and one
    distractor. Read the comment above each block and hide the line that does
    not do that job.
    """, """
    postcode = input("Enter a postcode: ")
    # take spaces off the front and back only
    # start
    postcode = postcode.strip(" ")
    postcode = postcode.replace(" ", "") #distractor
    # end
    # make every letter a capital
    # start
    postcode = postcode.upper()
    postcode = postcode.isupper() #distractor
    # end
    print("Tidied: " + postcode)
    print("Characters: " + str(len(postcode)))
    """, inputs=[["  sw1a 1aa "], ["ox1 2jd"]],
    note="""
    > **In the PLS:** `.strip(<char>)` removes a character from both ends,
    > `.replace(<s1>, <s2>)` replaces every `<s1>`, and `.upper()` / `.lower()`
    > change case. `.isupper()` only *tests* the case and gives `True` or
    > `False`.
    """)

puzzle(s, "Splitting an email", """
    `.find("@")` gives the position of the first `@` in the string (or `-1` if
    there is none).

    **Print the name part (before the `@`) and the domain part (after it).**
    """, """
    email = input("Enter your email address: ")
    # start
    at = email.find("@")
    name = email[0:at]
    name = email[0:at + 1] #distractor
    # end
    print("Name: " + name)
    # start
    domain = email[at + 1:len(email)]
    domain = email[at:len(email)] #distractor
    # end
    print("Domain: " + domain)
    """, inputs=[["sam.jones@school.org"], ["x@y.com"]])

puzzle(s, "Reading a record", """
    `.split(",")` cuts a string at every comma and gives back a **list** of the
    pieces. `parts[0]` is the first piece and `parts[1]` the second.

    **Read a record like `Sam,15,10B` and say how old the person will be next
    birthday.**
    """, """
    record = input("Enter name,age,form: ")
    # start
    parts = record.split(",")
    age = int(parts[1])
    age = age + 1
    print(parts[0] + " will be " + str(age) + " next birthday")
    age = parts[1] + 1 #distractor
    # end
    """, inputs=[["Sam,15,10B"], ["Priya,11,7C"]])

puzzle(s, "A secret letter", """
    Every character has a number code. `ord("A")` is `65` and `chr(65)` is
    `"A"`. The letters run in order, so adding 3 to a code moves three letters
    on.

    **Shift a capital letter three places along the alphabet** (use a letter
    from A to W).
    """, """
    letter = input("Enter a capital letter: ")
    # start
    code = ord(letter)
    code = code + 3
    newLetter = chr(code)
    print(letter + " becomes " + newLetter)
    newLetter = ord(code) #distractor
    # end
    """, inputs=[["A"], ["H"]])

puzzle(s, "A receipt line", """
    `"=" * 5` repeats a string to give `"====="`.

    `.format()` puts values into the `{}` placeholders of a string. Inside a
    placeholder, `<` means left-align and `>` right-align. A number gives the
    width, and `.2f` means a real number with exactly 2 decimal places. So
    `"{:<10}{:>8.2f}"` is a 10-character left-aligned column followed by an
    8-character right-aligned price.

    **Print the item and price between two lines of dashes.**
    """, """
    item = input("Item: ")
    price = float(input("Price: "))
    # start
    line = "-" * 18
    print(line)
    print("{:<10}{:>8.2f}".format(item, price))
    print(line)
    print("{:>10}{:<8.2f}".format(item, price)) #distractor
    # end
    """, inputs=[["Pencil", "0.5"], ["Calculator", "12.99"]])

# ── 4. Selection ────────────────────────────────────────────────────────────
s = section("04_selection", "pg1-sel", "4. Selection")

puzzle(s, "King or queen?", """
    `if` runs the indented lines below it only when its condition is `True`.
    `else` runs its lines when the condition is `False`.

    **Greet the king or the queen.**
    """, """
    choice = input("King or queen? ")
    if choice == "queen":
        print("Welcome, your majesty the queen")
    else:
        print("Welcome, your majesty the king")
    if choice = "queen": #distractor
    """, inputs=[["queen"], ["king"]], runs=2,
    note="""
    > **`=` or `==`?** One `=` *stores* a value. Two `==` *compares* two
    > values. A condition always needs a comparison.
    """)

puzzle(s, "Ice cubes", """
    Water freezes at **0 °C or below**.

    **Say whether the freezer is cold enough to make ice cubes.**
    """, """
    temperature = float(input("Freezer temperature in degrees Celsius: "))
    if temperature <= 0:
        print("Your ice cubes will freeze")
    else:
        print("Too warm for ice cubes")
    if temperature < 0: #distractor
    """, inputs=[["-18"], ["0"], ["4"]], runs=2)

puzzle(s, "What kind of character?", """
    `elif` ("else if") checks another condition when the ones before it were
    `False`. Only the first branch that is `True` runs.

    `.islower()` is `True` for a lowercase letter and `.isupper()` for a
    capital.

    **Say whether a character is lowercase, uppercase or not a letter.**
    """, """
    letter = input("Enter a single character: ")
    if letter.islower():
    # start
        print("lowercase")
    elif letter.isupper():
        print("uppercase")
    else:
        print("not a letter")
    elif letter.isdigit(): #distractor
    # end
    """, inputs=[["a"], ["Q"], ["7"], ["?"]], runs=3)

puzzle(s, "Speed check", """
    A stretch of motorway has a **maximum speed of 70 mph** and a **minimum of
    40 mph**. Exactly 70 and exactly 40 are both allowed.

    **Classify the driver's speed.**
    """, """
    speed = int(input("Enter your speed in mph: "))
    if speed > 70:
        print("Speeding - slow down!")
    elif speed >= 40:
        print("Acceptable speed - drive carefully")
    else:
        print("Too slow - this road has a 40 mph minimum")
    elif speed > 40: #distractor
    """, inputs=[["75"], ["70"], ["40"], ["39"]], runs=2)

puzzle(s, "Odd or even?", """
    An `if` can sit inside another `if`. This is **nested selection**.

    `.isdigit()` is `True` when every character is a digit 0-9, so it checks
    that `int()` will work before you call it. A number is even when it leaves
    no remainder after dividing by 2, so `number % 2 == 0`.

    **Say whether a whole number is odd or even, or that it is not a whole
    number.**
    """, """
    entry = input("Enter a whole number: ")
    if entry.isdigit():
        number = int(entry)
        if number % 2 == 0:
            print("even")
        else:
            print("odd")
    else:
        print("That is not a whole number")
        if number / 2 == 0: #distractor
    """, inputs=[["12"], ["7"], ["seven"]], runs=3)

puzzle(s, "Ticket prices", """
    A cinema ticket costs £12. Under-5s and anyone aged 65 or over get in
    **free**. On a Tuesday everyone else pays **half price**.

    **Work out the price.** `.lower()` means `Tuesday` and `TUESDAY` both
    count.
    """, """
    age = int(input("Enter your age: "))
    day = input("Enter the day: ").lower()
    price = 12
    # start
    if age < 5 or age >= 65:
        price = 0
    elif day == "tuesday":
        price = price / 2
    if age < 5 and age >= 65: #distractor
    elif day == "Tuesday": #distractor
    # end
    print("Ticket price: £{:.2f}".format(price))
    """, inputs=[["4", "monday"], ["70", "Tuesday"], ["30", "Tuesday"], ["30", "friday"], ["65", "friday"]],
    runs=2)

puzzle(s, "Grades", """
    **Turn a mark out of 100 into a grade:** 70 or more is an A, 55 or more a
    B, 40 or more a C, and anything lower a U.

    Only the first branch that is true runs, so the order of the conditions
    matters.
    """, """
    mark = int(input("Enter the mark out of 100: "))
    # start
    if mark >= 70:
        grade = "A"
    elif mark >= 55:
        grade = "B"
    elif mark >= 40:
        grade = "C"
    else:
        grade = "U"
    elif mark > 40: #distractor
    # end
    print("Grade " + grade)
    """, indent="student", inputs=[["70"], ["69"], ["55"], ["45"], ["40"], ["39"]], runs=2)

# ── 5. Looping with for ─────────────────────────────────────────────────────
s = section("05_for_loops", "pg1-for", "5. Looping with for")

puzzle(s, "Hello five times", """
    A `for` loop repeats the indented lines below it. `range(5)` gives the
    numbers 0, 1, 2, 3, 4, which is five numbers, so the loop runs five times.

    **Print `hello` five times, then `goodbye` once.**
    """, """
    for count in range(5):
        print("hello")
    print("goodbye")
    for count in range(1, 5): #distractor
    """)

puzzle(s, "Countdown", """
    `range(start, stop, step)` counts from `start` up to *but not including*
    `stop`, going up by `step` each time. A negative step counts down.

    **Count down 5, 4, 3, 2, 1, then print `Blast off!`**
    """, """
    for number in range(5, 0, -1):
        print(number)
    print("Blast off!")
    for number in range(5, 1, -1): #distractor
    for number in range(5, 0, 1): #distractor
    """)

puzzle(s, "Green bottles", """
    **Print a verse of *Ten Green Bottles* for any number of bottles.** The
    first two lines of a verse are sung twice.
    """, """
    bottles = int(input("How many green bottles? "))
    for count in range(2):
        print(str(bottles) + " green bottles")
        print("standing on the wall")
    print("and if one green bottle should accidentally fall")
    print("there'd be " + str(bottles - 1) + " green bottles")
    print("standing on the wall")
    print("there'd be " + str(bottles) - 1 + " green bottles") #distractor
    """, inputs=[["10"], ["3"]])

puzzle(s, "Square numbers", """
    **Print the squares of the first six even numbers (4, 16, 36 … 144), then
    the squares of the first six odd numbers (1, 9, 25 … 121).** Each list has a
    heading.
    """, """
    print("Even squares:")
    for number in range(2, 14, 2):
        print(number ** 2)
    print("Odd squares:")
    for number in range(1, 13, 2):
        print(number ** 2)
    for number in range(2, 12, 2): #distractor
    """)

puzzle(s, "Totals and averages", """
    A **running total** starts at 0 *before* the loop, and each time round
    the loop adds the next value to it.

    **Read four marks, then print their total and their average.**
    """, """
    # start
    total = 0
    for count in range(4):
        mark = int(input("Enter a mark: "))
        total = total + mark
    average = total / 4
        total = 0 #distractor
    # end
    print("Total: " + str(total))
    print("Average: " + str(average))
    """, inputs=[["10", "20", "30", "45"], ["7", "7", "8", "8"]])

puzzle(s, "Counting capitals", """
    `for letter in sentence` goes through a string one character at a time.

    **Count the capital letters in a sentence.**
    """, """
    sentence = input("Enter a sentence: ")
    # start
    capitals = 0
    for letter in sentence:
        if letter.isupper():
            capitals = capitals + 1
    print("Capital letters: " + str(capitals))
    if letter.upper(): #distractor
    # end
    """, indent="student", inputs=[["Ada Lovelace met Charles Babbage in London."], ["no capitals here"]])

puzzle(s, "Times tables", """
    `"{:>2} x {} = {:>3}".format(number, table, answer)` right-aligns `number`
    in 2 characters and `answer` in 3, so the columns line up.

    **Print a times table from 1 × to 12 ×.**
    """, """
    table = int(input("Which times table? "))
    # start
    for number in range(1, 13):
        answer = number * table
        print("{:>2} x {} = {:>3}".format(number, table, answer))
    for number in range(12): #distractor
        print("{:<2} x {} = {:<3}".format(number, table, answer)) #distractor
    # end
    """, inputs=[["7"], ["12"]])

# ── 6. Looping with while ───────────────────────────────────────────────────
s = section("06_while_loops", "pg1-while", "6. Looping with while")

puzzle(s, "The password", """
    A `while` loop repeats *while* its condition is `True`, and the condition
    is checked before each time round. You use it when you do not know in
    advance how many times to repeat.

    **Keep asking for the password until the user types `frog`, then let them
    in.**
    """, """
    password = input("Enter the password: ")
    while password != "frog":
        print("That's not right, try again")
        password = input("Enter the password: ")
    print("Well done, you are allowed in!")
    while password == "frog": #distractor
    """, inputs=[["toad", "newt", "frog"], ["frog"]])

puzzle(s, "Keep doubling", """
    **Keep doubling the number, printing each answer, until it reaches 1000 or
    more.** Then print the final message.
    """, """
    number = int(input("Enter a positive whole number: "))
    while number < 1000:
        number = number * 2
        print("...which doubled gives " + str(number))
    print("That is quite large enough, thank you")
    number = number ** 2 #distractor
    """, inputs=[["100"], ["3"]])

puzzle(s, "Guess my number", """
    The secret number is 7. **Give a hint after each wrong guess, then say how
    many guesses it took.** The line that counts the guesses is fixed in place
    at the end of the loop.
    """, """
    SECRET = 7
    guesses = 1
    guess = int(input("Guess my number (1-10): "))
    # start
    while guess != SECRET:
        if guess < SECRET:
            print("Too low")
        else:
            print("Too high")
        guess = int(input("Guess again: "))
    if guess > SECRET: #distractor
    # end
        guesses = guesses + 1
    print("You got it in " + str(guesses) + " guesses")
    """, inputs=[["3", "9", "7"], ["7"], ["10", "1", "7"]])

puzzle(s, "Digits only", """
    **Validation** checks that input is sensible before the program uses it.
    `not` turns `True` into `False`, so `while not entry.isdigit()` keeps
    asking while the entry is *not* all digits.

    **Ask until the user enters a whole number, then print its square.**
    """, """
    entry = input("Enter a whole number: ")
    while not entry.isdigit():
        print("Whoops - digits only, try again")
        entry = input("Enter a whole number: ")
    square = int(entry) ** 2
    print("The square is " + str(square))
    while entry.isdigit(): #distractor
    """, inputs=[["ten", "1.5", "12"], ["4"]])

puzzle(s, "Validating a range", """
    A Boolean **flag** remembers whether something has happened yet. Here
    `valid` starts `False`, and the loop stops once a good number has made it
    `True`.

    **Ask for a whole number from 1 to 5 until a valid one is entered, then
    print the number one bigger.**
    """, """
    valid = False
    while not valid:
        number = input("Enter a whole number from 1 to 5: ")
        if number.isdigit() and int(number) >= 1 and int(number) <= 5:
            valid = True
        else:
            print("Invalid")
    print("The next number is " + str(int(number) + 1))
        if number.isdigit() and int(number) > 1 and int(number) < 5: #distractor
    """, indent="student", inputs=[["0", "x", "5"], ["1"]])

puzzle(s, "Adding until zero", """
    A **sentinel** (or *rogue*) value is a special input that means "stop".
    Here it is 0. The first number is read *before* the loop, and each next
    number is read at the *end* of the loop, so the 0 is never added.

    **Add up the numbers entered until the user enters 0.**
    """, """
    total = 0
    # start
    number = int(input("Enter a number (0 to stop): "))
    while number != 0:
        total = total + number
        number = int(input("Enter a number (0 to stop): "))
    print("Total: " + str(total))
    while number == 0: #distractor
    # end
    """, inputs=[["5", "3", "10", "0"], ["0"]])

puzzle(s, "Adding up digits", """
    `number % 10` gives the last digit of a number, and `number // 10` removes
    that digit. Repeat until nothing is left.

    **Add up the digits of a positive whole number** (so 472 gives 13).
    """, """
    number = int(input("Enter a positive whole number: "))
    total = 0
    # start
    while number > 0:
        total = total + number % 10
        number = number // 10
    print("The digits add up to " + str(total))
        total = total + number // 10 #distractor
    # end
    """, inputs=[["472"], ["9"], ["10001"]])

# ── 7. Nested loops ─────────────────────────────────────────────────────────
s = section("07_nested_loops", "pg1-nest", "7. Nested loops")

puzzle(s, "A rectangle of stars", """
    A loop inside a loop is **nested repetition**. The inner loop runs all the
    way through *every time* the outer loop goes round once.

    **Print a rectangle of stars 5 wide and 3 high.** Each row is built up in
    `line` and printed once it is complete.
    """, """
    for row in range(3):
        line = ""
        for column in range(5):
            line = line + "*"
        print(line)
            line = "" #distractor
    """)

puzzle(s, "A triangle of stars", """
    The inner loop can use the outer loop's variable. Here row 1 has one star,
    row 2 has two, and so on.

    **Print a triangle of stars with the number of rows asked for.**
    """, """
    size = int(input("How many rows? "))
    # start
    for row in range(1, size + 1):
        line = ""
        for column in range(row):
            line = line + "*"
        print(line)
    for column in range(size): #distractor
    # end
    """, indent="student", inputs=[["4"], ["1"]])

puzzle(s, "Team scores", """
    Any kind of loop can go inside another. Here a `while` loop validates each
    player's score inside a `for` loop over the players.

    **Read a score from 0 to 10 for each of three players, re-asking until it
    is valid, and print the team total.**
    """, """
    total = 0
    for player in range(1, 4):
        score = int(input("Score for player " + str(player) + ": "))
        while score < 0 or score > 10:
            print("Scores must be from 0 to 10")
            score = int(input("Score for player " + str(player) + ": "))
        total = total + score
    print("Team total: " + str(total))
        while score < 0 and score > 10: #distractor
    """, inputs=[["4", "12", "7", "-1", "10"], ["0", "0", "0"]])

puzzle(s, "A chessboard", """
    A square is dark when `row + column` is even. Brackets make sure the
    addition happens before the `%`, and the PLS recommends bracketing
    expressions anyway so they are easy to read.

    **Print 4 rows of a chessboard, 8 squares wide, using `#` for dark and `.`
    for light.**
    """, """
    for row in range(4):
        line = ""
        for column in range(8):
            if (row + column) % 2 == 0:
                line = line + "#"
            else:
                line = line + "."
        print(line)
            if row + column % 2 == 0: #distractor
    """)

puzzle(s, "A multiplication square", """
    **Print a multiplication square.** Each row starts with its number and a
    `|`, followed by that row's products, each right-aligned in 4 characters.
    """, """
    SIZE = 5
    # start
    for row in range(1, SIZE + 1):
        line = "{:>2} |".format(row)
        for column in range(1, SIZE + 1):
            line = line + "{:>4}".format(row * column)
        print(line)
    for column in range(1, SIZE): #distractor
    # end
    """, indent="student")

# ── 8. Putting it together ──────────────────────────────────────────────────
s = section("08_putting_it_together", "pg1-mix", "8. Putting it together")

puzzle(s, "Palindromes", """
    A palindrome reads the same backwards, like *level* or *racecar*.

    `range(len(word) - 1, -1, -1)` counts down through every position from
    the last to 0, so the loop can build the word backwards one character at
    a time.

    **Say whether a word is a palindrome.**
    """, """
    word = input("Enter a word: ").lower()
    # start
    backwards = ""
    for index in range(len(word) - 1, -1, -1):
        backwards = backwards + word[index]
    if backwards == word:
        print(word + " is a palindrome")
    else:
        print(word + " is not a palindrome")
    for index in range(len(word), 0, -1): #distractor
    # end
    """, indent="student", inputs=[["Level"], ["python"]], runs=2)

puzzle(s, "Counting vowels", """
    `VOWELS.find(letter)` is `-1` when `letter` is not one of the vowels, so
    `!= -1` means "is a vowel".

    **Count the vowels in a sentence.**
    """, """
    sentence = input("Enter a sentence: ").lower()
    VOWELS = "aeiou"
    # start
    vowels = 0
    for letter in sentence:
        if VOWELS.find(letter) != -1:
            vowels = vowels + 1
    print("Vowels: " + str(vowels))
    if VOWELS.find(letter) == -1: #distractor
    # end
    """, indent="student", inputs=[["Programming is fun"], ["Rhythm"]])

puzzle(s, "Password strength", """
    A password is **strong** when it has at least 8 characters, at least one
    digit and at least one capital letter. Two flags record whether a digit and
    a capital have been seen.

    There are **two blocks** to arrange. Each line moves only within its own
    block.
    """, """
    password = input("Choose a password: ")
    hasDigit = False
    hasCapital = False
    # start
    for character in password:
        if character.isdigit():
            hasDigit = True
        elif character.isupper():
            hasCapital = True
    # end
    # start
    if len(password) >= 8 and hasDigit and hasCapital:
        print("Strong password")
    else:
        print("Weak password")
    if len(password) > 8 and hasDigit and hasCapital: #distractor
    # end
    """, indent="student", inputs=[["Secret123"], ["secret123"], ["Sec1"], ["Abcdefg1"]], runs=2)

puzzle(s, "FizzBuzz", """
    Count from 1 to 20, but print `Fizz` for multiples of 3, `Buzz` for
    multiples of 5, and `FizzBuzz` for multiples of both.

    Two lines in the middle are fixed. That leaves **two blocks** to arrange,
    one before them and one after.
    """, """
    # start
    for number in range(1, 21):
        if number % 15 == 0:
            print("FizzBuzz")
    for number in range(20): #distractor
    # end
        elif number % 3 == 0:
            print("Fizz")
    # start
        elif number % 5 == 0:
            print("Buzz")
        else:
            print(number)
    # end
    """, indent="student")

puzzle(s, "Highest and lowest", """
    The first temperature starts off as both the highest and the lowest so
    far. Each later temperature is compared with them.

    A new temperature cannot be higher than the highest *and* lower than the
    lowest, so `elif` is enough.

    **Read five temperatures and print the highest and lowest.**
    """, """
    temperature = float(input("Temperature 1: "))
    highest = temperature
    lowest = temperature
    # start
    for day in range(2, 6):
        temperature = float(input("Temperature " + str(day) + ": "))
        if temperature > highest:
            highest = temperature
        elif temperature < lowest:
            lowest = temperature
    if temperature > lowest: #distractor
    # end
    print("Highest: {:.1f}".format(highest))
    print("Lowest: {:.1f}".format(lowest))
    """, indent="student", inputs=[["12.5", "9", "15.25", "-2", "3"], ["5", "4", "3", "2", "1"]])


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


root = {"name": "Parsons GCSE 1", "id": "parsons-gcse-1", "children": []}
checks = {}
for sec in SECTIONS:
    children = []
    for n, p in enumerate(sec["puzzles"], 1):
        pid = f"{sec['id']}-{n:02d}"
        write(os.path.join(OUT, sec["folder"], f"c{n:02d}.py"), p["py"])
        write(os.path.join(OUT, sec["folder"], f"c{n:02d}.md"), guide(p, n))
        child = {"id": pid, "name": f"{n}. {p['name']}", "guide": f"c{n:02d}.md", "py": f"c{n:02d}.py",
                 "typ": "parsons", "parsons": {"indent": p["indent"]}}
        children.append(child)
        checks[pid] = {"file": f"{sec['folder']}/c{n:02d}.py", "indent": p["indent"], "inputs": p["inputs"]}
    write(os.path.join(OUT, sec["folder"], "book.json"),
          json.dumps({"name": sec["name"], "id": sec["id"], "children": children}, indent=2, ensure_ascii=False) + "\n")
    root["children"].append({"id": sec["id"], "name": sec["name"], "bookLink": f"./{sec['folder']}/book.json"})
write(os.path.join(OUT, "book.json"), json.dumps(root, indent=2, ensure_ascii=False) + "\n")
write(os.path.join(OUT, "checks.json"), json.dumps(checks, indent=2, ensure_ascii=False) + "\n")
print(sum(len(s["puzzles"]) for s in SECTIONS), "puzzles in", len(SECTIONS), "sections")

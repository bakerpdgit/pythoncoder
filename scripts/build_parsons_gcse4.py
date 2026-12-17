"""Generate the Parsons GCSE 4 learning book (python scripts/build_parsons_gcse4.py ParsonsGCSE4).

Exam-style questions: longer programs in the style of the Edexcel Paper 2
"the lines of this program are in the wrong order" questions. Fixed comments
divide each program into sections, each with its own block, and most leave
the indentation to the student. Every guide ends with questions to think
about, which are not marked.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parsons_gcse_common import HOW_TO, STUDENT_INDENT, build, puzzle, section  # noqa: E402,F401

OUT = sys.argv[1]

EXAM_INTRO = HOW_TO + """

    > **Exam-style questions.** These are longer programs, like the Paper 2
    > questions that give you the lines of a program in the wrong order. The
    > comments are fixed and split the program into parts, and each part is
    > its own block: a line only moves within its part. Read the whole program
    > before you start, and use the example runs to check your thinking.
    """

# ── 1. Selection, loops and subprograms ─────────────────────────────────────
s = section("01_selection_loops_subprograms", "pg4-a", "1. Selection, loops and subprograms")

puzzle(s, "Café receipt", """
    A café wants a program that prints a receipt. For each item on the menu
    it asks how many the customer wants. Each item bought is printed on the
    receipt with its quantity, its cost and the running subtotal. Items with
    a quantity of 0 are left off. At the end, VAT at 20% is added to the
    subtotal.
    """, """
    # Café receipt
    # Constants and menu
    VAT_RATE = 0.2
    items = ["Tea", "Coffee", "Toastie", "Cake"]
    prices = [1.80, 2.40, 4.50, 2.95]
    # Main program
    subtotal = 0
    print("{:<10}{:>4}{:>8}{:>10}".format("Item", "Qty", "Cost", "Subtotal"))
    # start
    for index in range(len(items)):
        quantity = int(input("How many " + items[index] + "? "))
        if quantity > 0:
            cost = quantity * prices[index]
            subtotal = subtotal + cost
            print("{:<10}{:>4}{:>8.2f}{:>10.2f}".format(items[index], quantity, cost, subtotal))
        if quantity >= 0: #distractor
            subtotal = cost #distractor
    # end
    # Add VAT and print the totals
    # start
    vat = subtotal * VAT_RATE
    print("{:<22}{:>10.2f}".format("VAT", vat))
    print("{:<22}{:>10.2f}".format("Total", subtotal + vat))
    vat = VAT_RATE / subtotal #distractor
    # end
    """, indent="student", inputs=[["2", "0", "1", "3"], ["0", "1", "0", "0"]], runs=1, intro=EXAM_INTRO,
    questions=[
        "Which line would you change to charge VAT at 5%?",
        "What would be printed if the customer bought nothing at all?",
        "Why does the `if` test `quantity > 0` rather than `quantity >= 0`?",
    ])

puzzle(s, "Times tables quiz", """
    A quiz asks three questions. If the user types anything that is not a
    whole number, it says so and asks the same question again. A correct
    answer adds 1 to the score and says what the score is now. A wrong answer
    is told the right one. The final score is printed at the end.
    """, """
    # Times tables quiz
    questions = ["What is 7 x 8?", "What is 12 x 12?", "What is 6 x 9?"]
    answers = [56, 144, 54]
    score = 0
    # start
    for index in range(len(questions)):
        reply = input(questions[index] + " ")
        while not reply.isdigit():
            print("Please type a whole number")
            reply = input(questions[index] + " ")
        if not reply.isdigit(): #distractor
    # end
        # Mark the answer
    # start
        if int(reply) == answers[index]:
            score = score + 1
            print("Correct! Your score is " + str(score))
        else:
            print("Wrong: the answer is " + str(answers[index]))
        if reply == answers[index]: #distractor
    # end
    print("You scored " + str(score) + " out of " + str(len(questions)))
    """, indent="student", inputs=[["56", "abc", "100", "54"], ["seven", "8 x 7", "56", "144", "9x6", "45"]], runs=2,
    questions=[
        "What would go wrong if the `while` loop were replaced by an `if`?",
        "Why does the program compare `int(reply)` with the answer, rather than `reply`?",
        "How could you change the program so that it asks five questions?",
    ])

puzzle(s, "Unit converter", """
    A program converts units. It shows a menu again and again until the user
    chooses 3 to quit. Choice 1 converts kilometres to miles and choice 2
    kilograms to pounds, each using a function. Any other choice is
    rejected.
    """, """
    # Unit converter
    # Subprograms
    # start
    def kmToMiles(km):
        return (km * 0.621)
        return (km / 0.621) #distractor
    # end
    def kgToPounds(kg):
        return (kg * 2.205)
    # Main program
    choice = ""
    # start
    while choice != "3":
        print("1. Kilometres to miles")
        print("2. Kilograms to pounds")
        print("3. Quit")
        choice = input("Choose 1, 2 or 3: ")
    while choice == "3": #distractor
    # end
        # Carry out the choice
    # start
        if choice == "1":
            km = float(input("Kilometres: "))
            print("{:.2f} miles".format(kmToMiles(km)))
        elif choice == "2":
            kg = float(input("Kilograms: "))
            print("{:.2f} pounds".format(kgToPounds(kg)))
        elif choice != "3":
            print("Invalid choice")
        else: #distractor
    # end
    print("Goodbye")
    """, indent="student", inputs=[["1", "5", "4", "2", "10", "3"], ["3"]], runs=1,
    questions=[
        "Why is the last test `elif choice != \"3\"` and not `else`?",
        "Why is `choice` set to `\"\"` before the loop?",
        "Add a choice to convert centimetres to inches (1 inch is 2.54 cm). Which lines would you add, and where?",
    ])

puzzle(s, "Password checker", """
    A new password must have at least 8 characters, at least one capital
    letter and at least one digit. The function `strongEnough` checks a
    password and returns `True` or `False`. The main program keeps asking
    until a strong enough password is entered.
    """, """
    # Password checker
    def strongEnough(password):
        hasCapital = False
        hasDigit = False
    # start
        for character in password:
            if character.isupper():
                hasCapital = True
            elif character.isdigit():
                hasDigit = True
        return (len(password) >= 8 and hasCapital and hasDigit)
            if character.islower(): #distractor
        return (len(password) >= 8 or hasCapital or hasDigit) #distractor
    # end
    # Main program
    password = input("New password: ")
    # start
    while not strongEnough(password):
        print("Use 8 or more characters, with a capital letter and a digit")
        password = input("New password: ")
    print("Password accepted")
    while strongEnough(password): #distractor
    # end
    """, indent="student", inputs=[["abc", "abcdefgh", "Abcdefgh", "Abcdefg1"], ["Secret99"], ["12345678", "ABCDEFG1"]],
    runs=1,
    questions=[
        "Why can `elif` be used for the digit test? Would `if` work too?",
        "Which passwords in the example run fail, and why?",
        "Change the function so that a password must also contain a lower-case letter.",
    ])

# ── 2. Strings, lists and algorithms ────────────────────────────────────────
s = section("02_strings_lists_algorithms", "pg4-b", "2. Strings, lists and algorithms")

puzzle(s, "Caesar cipher", """
    A Caesar cipher replaces each letter with the letter a fixed number of
    places further on in the alphabet, wrapping round from Z back to A.
    Anything that is not a letter is left as it is.

    `ord("A")` is 65, so `ord(letter) - ord("A")` is a letter's position in
    the alphabet, from 0 to 25. `% 26` wraps a position past 25 back round.
    """, """
    # Caesar cipher
    message = input("Message: ").upper()
    shift = int(input("Shift: "))
    encrypted = ""
    # start
    for letter in message:
        if letter.isalpha():
            position = ord(letter) - ord("A")
            position = (position + shift) % 26
            encrypted = encrypted + chr(position + ord("A"))
        else:
            encrypted = encrypted + letter
        position = position + shift % 26 #distractor
            encrypted = encrypted + chr(position) #distractor
    # end
    print(encrypted)
    """, indent="student", inputs=[["Hello, World!", "3"], ["xyz", "4"], ["Khoor", "23"]], runs=2,
    questions=[
        "What shift turns an encrypted message back into the original?",
        "Why is `position + shift % 26` not the same as `(position + shift) % 26`?",
        "What happens to digits and spaces, and why?",
    ])

puzzle(s, "Seating plan", """
    A theatre stores its seats in a two-dimensional list: one list per row,
    `0` for a free seat and `1` for one that is taken. Rows are lettered A, B,
    C. The program counts the free seats, then finds the first free seat,
    searching row by row from the front.
    """, """
    # Seating plan
    seats = [[1, 1, 1, 1], [1, 0, 1, 0], [0, 0, 1, 1]]
    # Count the free seats
    free = 0
    # start
    for row in seats:
        for seat in row:
            if seat == 0:
                free = free + 1
    print(str(free) + " seats are free")
    for seat in seats: #distractor
    # end
    # Find the first free seat
    found = False
    row = 0
    # start
    while row < len(seats) and not found:
        seat = 0
        while seat < len(seats[row]) and not found:
            if seats[row][seat] == 0:
                found = True
            else:
                seat = seat + 1
        if not found:
            row = row + 1
            if seats[seat][row] == 0: #distractor
    # end
    if found:
        print("First free seat: " + chr(ord("A") + row) + str(seat + 1))
    """, indent="student",
    questions=[
        "Why does `row` only go up when the seat has not been found?",
        "Change one value in `seats` so that the first free seat is A3. What does the program print now?",
        "What would be printed if every seat were taken?",
    ])

puzzle(s, "Leaderboard", """
    A game keeps each player's record as `[name, score]`. The program sorts
    the records into order, highest score first, with a bubble sort, then
    prints a numbered leaderboard.

    The sort keeps passing through the list until a pass makes no swaps.
    """, """
    # Leaderboard
    players = [["Ava", 32], ["Ben", 47], ["Cai", 18], ["Dee", 47], ["Eli", 51]]
    # Bubble sort, highest score first
    swapped = True
    # start
    while swapped:
        swapped = False
        for index in range(len(players) - 1):
            if players[index][1] < players[index + 1][1]:
                temp = players[index]
                players[index] = players[index + 1]
                players[index + 1] = temp
            if players[index][1] <= players[index + 1][1]: #distractor
                players[index + 1] = players[index] #distractor
    # end
                swapped = True
    # Print the leaderboard
    # start
    for index in range(len(players)):
        print("{}. {:<5}{:>4}".format(index + 1, players[index][0], players[index][1]))
        print("{}. {:<5}{:>4}".format(index, players[index][0], players[index][1])) #distractor
    # end
    """, indent="student",
    questions=[
        "Which comparison would you change to sort lowest score first?",
        "Why is `temp` needed for the swap?",
        "Ben and Dee have the same score. Which of them comes first on the leaderboard, and why?",
    ])

puzzle(s, "Dice simulation", """
    A simulation rolls two dice 200 times and counts how often each total
    from 2 to 12 comes up. `counts[0]` counts totals of 2, `counts[1]` totals
    of 3, and so on. It then prints a bar chart with one `*` for every 2
    rolls.
    """, """
    # Dice simulation
    import random
    ROLLS = 200
    # Set up eleven counts of zero
    counts = []
    # start
    for total in range(11):
        counts.append(0)
    # end
    # Roll the dice
    # start
    for roll in range(ROLLS):
        total = random.randint(1, 6) + random.randint(1, 6)
        counts[total - 2] = counts[total - 2] + 1
        total = random.randint(2, 12) #distractor
    # end
    # Print the chart
    # start
    for total in range(2, 13):
        print("{:>2} {}".format(total, "*" * (counts[total - 2] // 2)))
        print("{:>2} {}".format(total, "*" * counts[total] // 2)) #distractor
    # end
    """, indent="student", inputs=[[], []],
    note="""
    > Your chart will be different each time: the rolls are random.
    """,
    questions=[
        "Why is `random.randint(2, 12)` not the same as adding two dice?",
        "Which total comes up most often, and why?",
        "Why does the chart use `counts[total - 2]`?",
    ])

# ── 3. Files and graphics ───────────────────────────────────────────────────
s = section("03_files_and_graphics", "pg4-c", "3. Files and graphics")

TEMPERATURES = """
    Mon,12.5
    Tue,15.0
    Wed,9.5
    Thu,17.5
    Fri,14.0
    Sat,8.0
    Sun,11.5
    """

puzzle(s, "Weather records", """
    `temperatures.csv` holds one record per day: the day and its highest
    temperature. The program reads the records into a two-dimensional list,
    finds the hottest and coldest days, and works out the mean temperature.
    """, """
    # Weather records
    # Read the file
    readings = []
    file = open("temperatures.csv", "r")
    # start
    for line in file:
        fields = line.strip().split(",")
        readings.append([fields[0], float(fields[1])])
    file.close()
        readings.append([fields[0], fields[1]]) #distractor
    # end
    # Find the hottest and coldest days
    hottest = 0
    coldest = 0
    # start
    for index in range(1, len(readings)):
        if readings[index][1] > readings[hottest][1]:
            hottest = index
        elif readings[index][1] < readings[coldest][1]:
            coldest = index
        if readings[index][1] > hottest: #distractor
    # end
    # Work out the mean
    total = 0
    # start
    for reading in readings:
        total = total + reading[1]
        total = total + readings[1] #distractor
    # end
    mean = total / len(readings)
    print("Hottest: " + readings[hottest][0])
    print("Coldest: " + readings[coldest][0])
    print("Mean: {:.1f}".format(mean))
    """, indent="student", files={"temperatures.csv": TEMPERATURES},
    questions=[
        "Why does the search loop start at index 1?",
        "Why must the temperature be converted with `float()` as it is read?",
        "How would you also print the hottest temperature itself?",
    ])

NAMES = """
    Amir
    Bethany
    Chidi
    Dmitri
    Ellie
    Farah
    Gareth
    Hana
    Isaac
    """

puzzle(s, "Finding a name", """
    `names.txt` holds a list of names in alphabetical order, one per line.
    The program reads them into a list, then uses a **binary search** to find
    the name the user types. It prints each name it checks on the way.
    """, """
    # Finding a name
    # Read the names
    file = open("names.txt", "r")
    lines = file.readlines()
    file.close()
    names = []
    # start
    for line in lines:
        names.append(line.strip())
        names.append(line) #distractor
    # end
    # Binary search
    target = input("Name to find: ")
    low = 0
    high = len(names) - 1
    found = False
    # start
    while low <= high and not found:
        middle = (low + high) // 2
        middle = low + high // 2 #distractor
    # end
        print("Checking " + names[middle])
    # start
        if names[middle] == target:
            found = True
        elif names[middle] < target:
            low = middle + 1
        else:
            high = middle - 1
            low = middle - 1 #distractor
    # end
    if found:
        print(target + " is name " + str(middle + 1) + " of " + str(len(names)))
    else:
        print(target + " is not in the file")
    """, indent="student", files={"names.txt": NAMES},
    inputs=[["Gareth"], ["Amir"], ["Isaac"], ["Bob"], ["Ellie"], ["Zak"]], runs=2,
    questions=[
        "Why must the names be in alphabetical order for a binary search?",
        "What is the largest number of names a binary search of this file could check?",
        "Why is each line stripped before it is added to the list?",
    ])

STOCK = """
    pens,40
    rulers,12
    glue,15
    scissors,9
    """

puzzle(s, "Stock update", """
    A shop keeps its stock in `stock.csv`. The program reads the records,
    asks how many of each item were sold today, and takes that away. It saves
    the new stock to `newstock.csv`, then lists the items with fewer than 10
    left, which need reordering.
    """, r"""
    # Stock update
    REORDER_LEVEL = 10
    # Read the stock
    stock = []
    file = open("stock.csv", "r")
    # start
    for line in file:
        fields = line.strip().split(",")
        stock.append([fields[0], int(fields[1])])
    file.close()
    # end
    # Take away today's sales
    # start
    for item in stock:
        sold = int(input("How many " + item[0] + " sold? "))
        item[1] = item[1] - sold
        item[1] = sold #distractor
    # end
    # Save the new stock
    file = open("newstock.csv", "w")
    # start
    for item in stock:
        file.write(item[0] + "," + str(item[1]) + "\n")
    file.close()
        file.write(item[0] + "," + item[1] + "\n") #distractor
    # end
    # List the items to reorder
    print("Reorder:")
    # start
    for item in stock:
        if item[1] < REORDER_LEVEL:
            print(item[0])
        if item[1] <= REORDER_LEVEL: #distractor
    # end
    """, indent="student", files={"stock.csv": STOCK}, inputs=[["5", "2", "10", "0"], ["0", "0", "0", "9"]], runs=1,
    questions=[
        "Why is the new stock written to a different file rather than back to `stock.csv`?",
        "Which items need reordering if nothing at all is sold?",
        "What would happen if someone typed `-3` for the number sold?",
    ])

puzzle(s, "Sales bar chart", """
    A turtle program draws a bar chart of five days' sales. The procedure
    `bar` draws one filled bar of the height given, 40 wide, and leaves the
    turtle at its bottom right corner, facing right. Days with sales of 100
    or more are green, the rest orange. The turtle moves on 10 between bars,
    which draws the line along the bottom of the chart.
    """, """
    # Sales bar chart
    import turtle
    sales = [40, 90, 65, 120, 105]
    pen = turtle.Turtle()
    pen.penup()
    pen.setposition(-125, -60)
    pen.pendown()
    # Draw one bar
    def bar(height):
        pen.begin_fill()
    # start
        pen.left(90)
        pen.forward(height)
        pen.right(90)
        pen.forward(40)
        pen.right(90)
        pen.forward(height)
        pen.left(90)
        pen.forward(40 + height) #distractor
    # end
        pen.end_fill()
    # Draw the chart
    # start
    for value in sales:
        if value >= 100:
            pen.fillcolor("green")
        else:
            pen.fillcolor("orange")
        bar(value)
        bar(sales) #distractor
    # end
        pen.forward(10)
    turtle.done()
    """, indent="student", picture=True,
    questions=[
        "Why must `bar` leave the turtle facing right?",
        "Why is the pen lifted to move the turtle to its starting point?",
        "Which lines would you change to make each bar 30 wide with a gap of 20?",
    ])


build(OUT, "Parsons GCSE 4", "parsons-gcse-4")

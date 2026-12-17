"""Generate the Parsons GCSE 2 learning book (python scripts/build_parsons_gcse2.py ParsonsGCSE2).

Lists and subprograms. Writes ParsonsGCSE2/<section>/book.json, cNN.md, cNN.py,
the root book.json and checks.json. Each guide's example run comes from running
the answer.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parsons_gcse_common import HOW_TO, STUDENT_INDENT, build, puzzle, section  # noqa: E402

OUT = sys.argv[1]

# ── 1. Lists ────────────────────────────────────────────────────────────────
s = section("01_lists", "pg2-list", "1. Lists")

puzzle(s, "Numbered friends", """
    A **list** holds several values under one name. The items are numbered
    from **0**, so `friends[0]` is the first item and `len(friends)` is how
    many items there are.

    **Print a numbered list of the friends, starting from 1.**
    """, """
    friends = ["Julie", "Naveena", "Annabel", "Issy"]
    for index in range(len(friends)):
        print(str(index + 1) + ") " + friends[index])
    for index in range(1, len(friends)): #distractor
        print(str(index) + ") " + friends[index]) #distractor
    """, intro=HOW_TO,
    note="""
    > **PLS lists.** Make an empty list with `[]` or `list()`. Change a list
    > with `.append(item)`, `.insert(index, item)` and `del list[index]`.
    """)

puzzle(s, "Favourite flowers", """
    `.append(item)` adds an item to the **end** of a list.

    **Ask for three favourite flowers, store them in a list, then print the
    list.**
    """, """
    flowers = []
    for count in range(3):
        flower = input("Enter a favourite flower: ")
        flowers.append(flower)
    print("So you like " + str(flowers))
        flowers = [] #distractor
    """, inputs=[["rose", "tulip", "daisy"]])

puzzle(s, "Changing a playlist", """
    Each change to the playlist is followed by printing it, so you can see
    what the change did.

    **Use the example run to put the changes in the right order.**
    """, """
    playlist = ["Yellow", "Hello"]
    print(playlist)
    # start
    playlist.append("Valerie")
    print(playlist)
    playlist.insert(0, "Happy")
    print(playlist)
    del playlist[1]
    print(playlist)
    playlist.insert(1, "Happy") #distractor
    del playlist[2] #distractor
    # end
    print("Now playing: " + playlist[0])
    """,
    note="""
    > `.insert(0, item)` puts the item **before** the one at index 0, so it
    > becomes the new first item. `del playlist[1]` removes the item at index
    > 1, and the items after it move up one place.
    """)

puzzle(s, "Keeping colours in order", """
    The list of colours is in alphabetical order. **Add the new colour in the
    right place so the list stays in order.**

    The loop moves `index` along while the colour at that index comes before
    the new one. Comparing strings with `<` compares them alphabetically.
    """, """
    colours = ["blue", "green", "indigo", "red", "yellow"]
    colour = input("Enter a new colour: ")
    # start
    index = 0
    while index < len(colours) and colours[index] < colour:
        index = index + 1
    colours.insert(index, colour)
    print("In order: " + str(colours))
    while colours[index] < colour and index < len(colours): #distractor
    # end
    """, inputs=[["orange"], ["aqua"], ["zaffre"]], runs=2,
    note="""
    > **Why the order of the test matters.** Python stops checking an `and` as
    > soon as one side is `False`. Testing `index < len(colours)` first means
    > `colours[index]` is never looked at once `index` has run off the end of
    > the list.
    """)

puzzle(s, "No cheese please", """
    `.remove` is not in the PLS, so instead of taking items out of a list,
    this program builds a **new** list of the items to keep.

    **Make a list of the meals that do not contain cheese.**
    """, """
    meals = ["fish and chips", "cheeseburger", "cheese on toast", "pizza", "macaroni cheese", "salad"]
    # start
    noCheese = []
    for meal in meals:
        if meal.find("cheese") == -1:
            noCheese.append(meal)
    print(noCheese)
        if meal.find("cheese") != -1: #distractor
    # end
    """)

puzzle(s, "Removing absences", """
    A mark of `-1` means the student was absent. **Delete every `-1` from the
    list.**

    After `del marks[index]` the next item moves into position `index`, so
    `index` only goes up when nothing was deleted. A `for` loop over
    `range(len(marks))` cannot do that, because the list gets shorter while it
    runs.
    """, """
    marks = [12, -1, 15, -1, -1, 9]
    # start
    index = 0
    while index < len(marks):
        if marks[index] == -1:
            del marks[index]
        else:
            index = index + 1
    for index in range(len(marks)): #distractor
    # end
    print(marks)
    """)

# ── 2. Totals and searches ──────────────────────────────────────────────────
s = section("02_totals_and_searches", "pg2-search", "2. Totals and searches")

puzzle(s, "Total and average", """
    A **running total** starts at 0 and has each item added to it in turn.

    **Work out the total and the average of the scores.**
    """, """
    scores = [7, 12, 9, 15, 4]
    # start
    total = 0
    for score in scores:
        total = total + score
    average = total / len(scores)
        total = 0 #distractor
    # end
    print("Total: " + str(total))
    print("Average: {:.1f}".format(average))
    """,
    note="""
    > `sum()`, `max()` and `min()` are not in the PLS, so totals and highest
    > values are worked out with a loop.
    """)

puzzle(s, "Who is tallest?", """
    Two lists **in step**: `names[index]` and `heights[index]` describe the
    same person.

    `position` remembers where the tallest person so far is. It starts at 0,
    so the loop starts comparing from index 1.

    **Print the name and height of the tallest person.**
    """, """
    names = ["Amir", "Beth", "Cara", "Dev", "Ella"]
    heights = [152, 167, 149, 171, 175]
    # start
    position = 0
    for index in range(1, len(heights)):
        if heights[index] > heights[position]:
            position = index
    print(names[position] + " is the tallest at " + str(heights[position]) + " cm")
    for index in range(1, len(heights) - 1): #distractor
        if heights[index] < heights[position]: #distractor
    # end
    """)

puzzle(s, "Below freezing", """
    **Count how many days were below freezing (less than 0 degrees).**
    """, """
    temperatures = [3, -2, 0, -5, 4, -1, 6]
    # start
    count = 0
    for temperature in temperatures:
        if temperature < 0:
            count = count + 1
    print(str(count) + " days below freezing")
        if temperature <= 0: #distractor
            count = 1 #distractor
    # end
    """)

puzzle(s, "Guess my pet", """
    **Keep asking the user to guess one of the pets until they get one right.**

    `in` is not a test in the PLS, so a `for` loop checks the guess against each
    pet and a flag records a match.
    """, """
    pets = ["goldfish", "gerbil", "frog", "mouse"]
    correct = False
    # start
    while not correct:
        guess = input("Guess one of my pets: ").lower()
        for pet in pets:
            if pet == guess:
                correct = True
        if not correct:
            print("Sorry, try again...")
    print("Well done!")
            if pet != guess: #distractor
    # end
    """, indent="student", inputs=[["cat", "dog", "Frog"], ["mouse"]])

puzzle(s, "Melissa's words", """
    Melissa only likes words that begin with `p` and end with a vowel, like
    *please* or *pea*.

    **Read five words and keep the ones Melissa likes in a list.**

    The last letter of `word` is `word[len(word) - 1]`. The PLS has no negative
    indexes.
    """, """
    VOWELS = "aeiou"
    liked = []
    # start
    for count in range(5):
        word = input("Enter a word: ").lower()
        if word[0] == "p" and VOWELS.find(word[len(word) - 1]) != -1:
            liked.append(word)
    print("Melissa likes " + str(liked))
        if word[0] == "p" or VOWELS.find(word[len(word) - 1]) != -1: #distractor
        if word[0] == "p" and VOWELS.find(word[len(word)]) != -1: #distractor
    # end
    """, inputs=[["please", "pea", "Plum", "apple", "pizza"], ["pen", "tree", "Piano", "pot", "pie"]])

puzzle(s, "Who passed?", """
    The pass mark is 50 or more.

    **Print the name and mark of everyone who passed.**
    """, """
    names = ["Ava", "Ben", "Cai", "Dee", "Eli"]
    marks = [64, 49, 50, 81, 32]
    PASS_MARK = 50
    # start
    for index in range(len(names)):
        if marks[index] >= PASS_MARK:
            print(names[index] + " passed with " + str(marks[index]))
        if marks[index] > PASS_MARK: #distractor
            print(names[index] + " passed with " + marks[index]) #distractor
    # end
    """)

# ── 3. Lists of strings and split ───────────────────────────────────────────
s = section("03_split", "pg2-split", "3. Lists of strings and split")

puzzle(s, "Words in a sentence", """
    `.split(" ")` cuts a string at every space and gives back a **list** of the
    pieces.

    **Print how many words a sentence has, then its first and last words.**
    """, """
    sentence = input("Enter a sentence: ")
    # start
    words = sentence.split(" ")
    print("Number of words: " + str(len(words)))
    print("First word: " + words[0])
    print("Last word: " + words[len(words) - 1])
    print("Number of words: " + str(len(sentence))) #distractor
    # end
    """, inputs=[["The cat sat on the mat"], ["Hello"]])

puzzle(s, "Shopping list", """
    The user types items until they enter a blank line. A blank line is the
    empty string `""`. A value that ends the input like this is called a
    **sentinel**.

    **Build the shopping list, then print it one item per line.**
    """, """
    items = []
    # start
    item = input("Item (blank to finish): ")
    while item != "":
        items.append(item)
        item = input("Item (blank to finish): ")
    print("You need " + str(len(items)) + " items:")
    for item in items:
        print("- " + item)
    # end
    """, inputs=[["eggs", "milk", "bread", ""], [""]], indent="student")

puzzle(s, "A table of squares", """
    **Read three decimal numbers into a list. Then print a table with a
    heading row, a line of dashes, and each number with its square, to 2
    decimal places.** Each column is 10 characters wide.

    `"{:>10}"` right-aligns a value in 10 characters, and `"{:>10.2f}"` does
    the same with 2 decimal places.
    """, """
    numbers = []
    # start
    for count in range(3):
        numbers.append(float(input("Enter a decimal: ")))
    print("{:>10}{:>10}".format("Number", "Square"))
    print("-" * 20)
    for number in numbers:
        print("{:>10.2f}{:>10.2f}".format(number, number ** 2))
        print("{:>10.2f}{:>10.2f}".format(number, number * 2)) #distractor
    # end
    """, inputs=[["1.5", "2", "3.25"]])

puzzle(s, "Lifespans", """
    A **record** keeps related values together. Here one is typed as a line
    of values separated by commas: first name, last name, year born, year
    died.

    **Print the person's name, surname first, and how old they lived to be.**
    """, """
    record = input("Enter first,last,born,died: ")
    # start
    fields = record.split(",")
    age = int(fields[3]) - int(fields[2])
    print(fields[1] + ", " + fields[0] + " lived to " + str(age))
    fields = record.split(" ") #distractor
    age = fields[3] - fields[2] #distractor
    # end
    """, inputs=[["Ada,Lovelace,1815,1852"], ["Alan,Turing,1912,1954"]])

puzzle(s, "The longest word", """
    **Find the longest word in a sentence.** If two words are equally long,
    the first one wins.
    """, """
    words = input("Enter a sentence: ").split(" ")
    # start
    longest = words[0]
    for word in words:
        if len(word) > len(longest):
            longest = word
    print("Longest word: " + longest)
        if len(word) >= len(longest): #distractor
    # end
    """, inputs=[["the quick brown foxes jumped"], ["a big red cat ran far"]])

puzzle(s, "Acronyms", """
    An **acronym** is made from the first letter of each word, in capitals.

    **Make the acronym for a phrase.**
    """, """
    phrase = input("Enter a phrase: ")
    acronym = ""
    # start
    words = phrase.split(" ")
    for word in words:
        acronym = acronym + word[0].upper()
    print(acronym)
        acronym = word[0].upper() #distractor
    # end
    """, inputs=[["as soon as possible"], ["Portable Network Graphics"]])

# ── 4. Two-dimensional lists ────────────────────────────────────────────────
s = section("04_two_dimensional", "pg2-2d", "4. Two-dimensional lists")

puzzle(s, "Noughts and crosses board", """
    A **two-dimensional list** is a list of lists: here, a list of three rows,
    each a list of three squares. `board[row][column]` is one square.

    **Print the board, one row per line.**
    """, """
    board = [["X", "O", "X"], [" ", "X", "O"], ["O", " ", "X"]]
    # start
    for row in range(3):
        line = ""
        for column in range(3):
            line = line + board[row][column]
        print(line)
            line = line + board[column][row] #distractor
            line = "" #distractor
    # end
    """)

puzzle(s, "Sales by shop", """
    Each row of `sales` is one shop and each column is one day.

    **Print each shop's total sales: add up along each row.**
    """, """
    shops = ["North", "South", "East"]
    sales = [[12, 15, 9, 20], [8, 11, 14, 6], [17, 13, 10, 12]]
    # start
    for row in range(len(sales)):
        total = 0
        for column in range(len(sales[row])):
            total = total + sales[row][column]
        print(shops[row] + ": " + str(total))
        total = total + sales[column][row] #distractor
    # end
    """, indent="student")

puzzle(s, "Sales by day", """
    The same table of sales: rows are shops and columns are days.

    **This time print each day's total: add up down each column.**
    """, """
    sales = [[12, 15, 9, 20], [8, 11, 14, 6], [17, 13, 10, 12]]
    # start
    for column in range(4):
        total = 0
        for row in range(3):
            total = total + sales[row][column]
        print("Day " + str(column + 1) + ": " + str(total))
        for row in range(4): #distractor
    # end
    """, indent="student")

puzzle(s, "Finding a form", """
    Each record is `[name, form, score]`, so `pupil[1]` is the pupil's form.

    **Print the name and score of every pupil in the form the user asks
    for.**
    """, """
    pupils = [["Ava", "7B", 82], ["Ben", "7A", 64], ["Cai", "7B", 71], ["Dee", "7A", 90]]
    form = input("Which form? ").upper()
    # start
    for pupil in pupils:
        if pupil[1] == form:
            print(pupil[0] + " scored " + str(pupil[2]))
        if pupil[0] == form: #distractor
            print(pupil[0] + " scored " + pupil[2]) #distractor
    # end
    """, inputs=[["7b"], ["7A"]])

puzzle(s, "Stock check", """
    Each record is `[item, number in stock]`. The first two lines after the
    list add a new record and sell two rulers.

    **Print every item with how many are in stock, or `out of stock` when
    there are none.**
    """, """
    stock = [["pens", 40], ["rulers", 12], ["glue", 0]]
    stock.append(["scissors", 15])
    stock[1][1] = stock[1][1] - 2
    # start
    for item in stock:
        if item[1] == 0:
            print(item[0] + ": out of stock")
        else:
            print(item[0] + ": " + str(item[1]))
        if item[0] == 0: #distractor
    # end
    """, indent="student")

puzzle(s, "Three in a row", """
    **Check each row of the board for three matching squares that are not
    empty.** `winner` stays `""` when no row has three in a line.
    """, """
    board = [["X", "O", "X"], ["O", "O", "O"], ["X", "X", " "]]
    winner = ""
    # start
    for row in range(3):
        if board[row][0] == board[row][1] and board[row][1] == board[row][2] and board[row][0] != " ":
            winner = board[row][0]
    if board[0][row] == board[1][row] and board[1][row] == board[2][row] and board[0][row] != " ": #distractor
    # end
    # start
    if winner == "":
        print("No row has three in a line")
    else:
        print(winner + " has three in a row")
    # end
    """, indent="student")

# ── 5. Procedures ───────────────────────────────────────────────────────────
s = section("05_procedures", "pg2-proc", "5. Procedures")

puzzle(s, "Triangles", r"""
    A **procedure** is a named block of code. `def` defines it, and nothing
    happens until it is **called** by writing its name with brackets. A
    procedure must be defined before it is called.

    **Define a procedure that prints a triangle, then call it twice.**
    """, r"""
    def triangle():
        print("   /\\")
        print("  /  \\")
        print(" /____\\")
    triangle()
    triangle()
    triangle #distractor
    """,
    note=r"""
    > `\\` inside a string prints one backslash. A single `\` starts a special
    > character, such as `\n` for a new line.
    """)

puzzle(s, "Head, shoulders, knees and toes", """
    Calling a procedure again repeats all of its lines.

    **Print the song using the procedure for its repeated lines.**
    """, """
    def headShoulders():
        print("Head, shoulders, knees and toes")
        print("Knees and toes")
    headShoulders()
    headShoulders()
    print("And eyes and ears and mouth and nose")
    headShoulders()
    """)

puzzle(s, "3, 2, 1, go!", """
    **Count down from 3 and print `Go!`, four times over.** The countdown is a
    procedure, called from inside a loop.
    """, """
    def countdown():
    # start
        for number in range(3, 0, -1):
            print(number)
        print("Go!")
        for number in range(3, 0): #distractor
    # end
    for count in range(4):
        countdown()
    """)

puzzle(s, "The letter I", """
    A procedure can call another procedure. `horizontal` is already written,
    and `letterI` calls it for the top and bottom of the letter.

    **Print a large letter I twice, with a blank line between them.**
    """, """
    def horizontal():
        print("-----")
    # start
    def letterI():
        horizontal()
        for row in range(3):
            print("{:^5}".format("|"))
        horizontal()
    letterI()
    print("")
    letterI()
            print("{:^5}".format("-")) #distractor
    # end
    """,
    note="""
    > `"{:^5}"` centres a value in 5 characters.
    """)

puzzle(s, "A menu", """
    **Show the menu and ask for a choice, again and again, until the user
    chooses 3.**
    """, """
    def showMenu():
        print("1. Start")
        print("2. Help")
        print("3. Quit")
    choice = ""
    # start
    while choice != "3":
        showMenu()
        choice = input("Choose: ")
    print("Goodbye")
    while choice == "3": #distractor
    # end
    """, inputs=[["2", "1", "3"], ["3"]], runs=1)

# ── 6. Parameters ───────────────────────────────────────────────────────────
s = section("06_parameters", "pg2-param", "6. Parameters")

puzzle(s, "Say hello", """
    A **parameter** is a variable in the brackets of a `def`. Each call passes
    in a value, called an **argument**, and the parameter holds it while the
    procedure runs.

    **Say hello to Jack, then to Jill.**
    """, """
    def sayHello(name):
        print("Hello " + name)
    sayHello("Jack")
    sayHello("Jill")
        print("Hello name") #distractor
    def sayHello(): #distractor
    """)

puzzle(s, "Fish and chips", """
    A procedure can take more than one parameter. The arguments are matched to
    the parameters in order.

    **Print `fish and chips`, then `salt and vinegar`.**
    """, """
    def combine(word1, word2):
        result = word1 + " and " + word2
        print(result)
    combine("fish", "chips")
    combine("salt", "vinegar")
        result = word1 + " and " + word1 #distractor
    combine("chips", "fish") #distractor
    """)

puzzle(s, "Rows of stars", """
    **Print a triangle five rows high.** Each row is printed by calling `row`
    with the character to use and how many of them.
    """, """
    def row(character, length):
        print(character * length)
    for size in range(1, 6):
        row("*", size)
        row("*", 5) #distractor
    for size in range(5): #distractor
    """)

puzzle(s, "There's a hole in my bucket", """
    **Print the first two verses of the song.** `dear` is already written.
    `verse` is called once for each verse, with the words that change.
    """, """
    def dear(name):
        print("Dear " + name)
    # start
    def verse(phrase, name, dears, ending):
        print(phrase)
        for count in range(dears):
            dear(name)
        print(phrase)
        for count in range(dears - 1):
            dear(name)
        print(ending)
    verse("There's a hole in my bucket", "Liza", 2, "A hole")
    verse("Then mend it", "Henry", 3, "Mend it")
        print(name) #distractor
    # end
    """, runs=1)

puzzle(s, "Drawing boxes", """
    **Draw a box 6 wide and 4 high, then one 3 wide and 3 high.** The sides
    of the box are the lines between the top and the bottom.
    """, """
    def box(width, height):
        print("+" + "-" * (width - 2) + "+")
        for row in range(height - 2):
            print("|" + " " * (width - 2) + "|")
        print("+" + "-" * (width - 2) + "+")
    box(6, 4)
    box(3, 3)
        for row in range(height): #distractor
    box(4, 6) #distractor
    """)

# ── 7. Functions ────────────────────────────────────────────────────────────
s = section("07_functions", "pg2-func", "7. Functions")

puzzle(s, "Area of a rectangle", """
    A **function** is a subprogram that sends a value back with `return`. The
    call stands for that value, so it can be stored, printed or used in a
    calculation. The PLS writes `return (<value>)` with brackets.

    **Use the function to print the area of a rectangle.**
    """, """
    # start
    def area(length, width):
        result = length * width
        return (result)
        print(result) #distractor
    # end
    length = float(input("Length: "))
    width = float(input("Width: "))
    # start
    print("Area: " + str(area(length, width)))
    print("Area: " + str(area)) #distractor
    # end
    """, inputs=[["3", "4.5"]],
    note="""
    > A procedure that prints its answer cannot be used in a calculation. A
    > function that returns it can.
    """)

puzzle(s, "A valid mark", """
    A function can return `True` or `False`. Here `validMark` decides whether
    the text typed is a whole number from 0 to 100.

    **Finish the function.** The main program below it keeps asking for a
    mark until a valid one is typed.
    """, """
    # start
    def validMark(text):
        valid = False
        if text.isdigit() and int(text) <= 100:
            valid = True
        return (valid)
        if int(text) <= 100 and text.isdigit(): #distractor
    # end
    mark = input("Enter a mark out of 100: ")
    while not validMark(mark):
        print("That is not a valid mark")
        mark = input("Enter a mark out of 100: ")
    print("Mark accepted: " + mark)
    """, inputs=[["abc", "150", "72"], ["100"]],
    note="""
    > `text.isdigit()` is tested first. If it is `False`, Python does not work
    > out `int(text)`, which would crash on text like `abc`.
    """)

puzzle(s, "A temperature table", """
    A function call can go anywhere a value can, even inside `.format()`.

    **Print a table of Celsius temperatures from 0 to 100 in steps of 20, with
    each one in Fahrenheit.**
    """, """
    def toFahrenheit(celsius):
        return (celsius * 9 / 5 + 32)
    for celsius in range(0, 101, 20):
        print("{:>4}C = {:>5.1f}F".format(celsius, toFahrenheit(celsius)))
        return (celsius * 5 / 9 + 32) #distractor
    for celsius in range(0, 100, 20): #distractor
    """)

puzzle(s, "Average and grade", """
    `average` is already written. It adds up a list of marks and returns their
    mean. `grade` turns a mark into a letter: A for 70 or more, B for 50 or
    more, otherwise C.

    **Finish `grade`, then use both functions to report on three marks.**
    """, """
    def average(marks):
        total = 0
        for mark in marks:
            total = total + mark
        return (total / len(marks))
    def grade(mark):
    # start
        if mark >= 70:
            return ("A")
        elif mark >= 50:
            return ("B")
        else:
            return ("C")
        elif mark > 50: #distractor
    # end
    marks = []
    for count in range(3):
        marks.append(int(input("Mark: ")))
    # start
    mean = average(marks)
    print("Average {:.1f} gives grade {}".format(mean, grade(mean)))
    print("Average {:.1f} gives grade {}".format(mean, grade(marks))) #distractor
    # end
    """, indent="student", inputs=[["80", "75", "90"], ["60", "55", "35"], ["30", "40", "20"]], runs=2)

puzzle(s, "Leap years", """
    A year is a leap year when it divides by 4, except that years dividing by
    100 are not, except that years dividing by 400 are. The tests have to be
    made in the right order.

    **Finish the function.** The main program uses it to say whether a year
    is a leap year.
    """, """
    # start
    def isLeapYear(year):
        if year % 400 == 0:
            return (True)
        elif year % 100 == 0:
            return (False)
        elif year % 4 == 0:
            return (True)
        else:
            return (False)
    # end
    year = int(input("Year: "))
    if isLeapYear(year):
        print(str(year) + " is a leap year")
    else:
        print(str(year) + " is not a leap year")
    """, inputs=[["2024"], ["1900"], ["2000"], ["2023"]], runs=2)

# ── 8. Scope ────────────────────────────────────────────────────────────────
s = section("08_scope", "pg2-scope", "8. Local and global variables")

puzzle(s, "Keeping the score", """
    A parameter is a **local** variable: changing it inside the function does
    not change anything outside. To keep the new value, the function returns
    it and the main program stores it.

    **Add 10 points to the score, then 5 more, printing the score each
    time.**
    """, """
    def addPoints(score, points):
        score = score + points
        return (score)
    score = 0
    # start
    score = addPoints(score, 10)
    print("Score: " + str(score))
    score = addPoints(score, 5)
    print("Score: " + str(score))
    addPoints(score, 10) #distractor
    # end
    """)

puzzle(s, "Same name, different variable", """
    The main program's `number` and the function's parameter `number` are two
    **different** variables that happen to share a name. Doubling the
    parameter does not touch the main program's `number`.

    **Print the number and its double.**
    """, """
    def double(number):
        number = number * 2
        return (number)
    number = int(input("Number: "))
    # start
    answer = double(number)
    print("Double " + str(number) + " is " + str(answer))
    number = double(number) #distractor
    # end
    """, inputs=[["21"], ["5"]])

puzzle(s, "Adding VAT", """
    `VAT_RATE` is a **global** constant: it is set in the main program, and
    the function can read it. `vat` is **local** to the function and does not
    exist outside it.

    **Print the price with VAT added.**
    """, """
    VAT_RATE = 0.2
    # start
    def withVat(price):
        vat = price * VAT_RATE
        return (price + vat)
    # end
    price = float(input("Price: "))
    # start
    print("With VAT: {:.2f}".format(withVat(price)))
    print("VAT: {:.2f}".format(vat)) #distractor
    # end
    """, inputs=[["12.50"], ["80"]],
    note="""
    > The distractor fails because `vat` only exists while `withVat` runs. The
    > main program gets the function's result through `return`.
    """)

puzzle(s, "Counting a letter", """
    **Count how many times the letter `e` appears in a word.**

    Where `return` goes matters: a function stops as soon as it returns. And
    printing a value is not the same as returning it.
    """, """
    # start
    def countLetter(text, letter):
        count = 0
        for character in text:
            if character == letter:
                count = count + 1
        return (count)
        print(count) #distractor
    # end
    word = input("Word: ").lower()
    print("It has " + str(countLetter(word, "e")) + " e's")
    """, inputs=[["Excellence"], ["banana"]], indent="student")

# ── 9. Standard algorithms ──────────────────────────────────────────────────
s = section("09_algorithms", "pg2-algo", "9. Standard algorithms")

puzzle(s, "Linear search", """
    A **linear search** checks each item in turn, from the start, until it
    finds the target or runs out of items. The `found` flag stops the loop
    early.

    **Search the list for a name and say where it is, or that it is not
    there.**
    """, """
    names = ["Ali", "Bea", "Cal", "Dee", "Eve"]
    target = input("Who are you looking for? ")
    found = False
    index = 0
    # start
    while index < len(names) and not found:
        if names[index] == target:
            found = True
        else:
            index = index + 1
    while index < len(names) and found: #distractor
    # end
    # start
    if found:
        print(target + " is at position " + str(index))
    else:
        print(target + " is not in the list")
    # end
    """, indent="student", inputs=[["Cal"], ["Ali"], ["Eve"], ["Zed"]], runs=2)

puzzle(s, "Binary search", """
    A **binary search** only works on a **sorted** list. It looks at the
    middle item. If that is not the target, it throws away the half of the
    list the target cannot be in, and repeats with the half that is left.

    `low` and `high` mark the part of the list still being searched.
    """, """
    names = ["Ali", "Bea", "Cal", "Dee", "Eve", "Fay", "Gus"]
    target = input("Name to find: ")
    low = 0
    high = len(names) - 1
    found = False
    # start
    while low <= high and not found:
        middle = (low + high) // 2
        if names[middle] == target:
            found = True
        elif names[middle] < target:
            low = middle + 1
        else:
            high = middle - 1
    while low < high and not found: #distractor
            low = middle #distractor
    # end
    if found:
        print(target + " found at position " + str(middle))
    else:
        print(target + " is not in the list")
    """, indent="student", inputs=[["Ali"], ["Gus"], ["Dee"], ["Bea"], ["Zed"], ["Abe"], ["Cat"]], runs=2)

puzzle(s, "Bubble sort", """
    A **bubble sort** compares each pair of neighbours and swaps them if they
    are the wrong way round. After each pass the largest value left has
    "bubbled" to the end, so each pass can stop one place sooner.

    **Sort the list, printing it after each pass.**
    """, """
    numbers = [5, 2, 9, 1, 7]
    # start
    for passNumber in range(len(numbers) - 1):
        for index in range(len(numbers) - 1 - passNumber):
            if numbers[index] > numbers[index + 1]:
                temp = numbers[index]
                numbers[index] = numbers[index + 1]
                numbers[index + 1] = temp
        print("After pass " + str(passNumber + 1) + ": " + str(numbers))
                numbers[index + 1] = numbers[index] #distractor
        for index in range(len(numbers) - passNumber): #distractor
    # end
    """, indent="student")

puzzle(s, "Merging two lists", """
    The heart of a **merge sort** is merging two lists that are already
    sorted. Take whichever front item is smaller, one at a time, until one
    list runs out. Then copy what is left of the other.

    **Finish the function.** Copying what is left of `right` is already done.
    """, """
    def merge(left, right):
        merged = []
        leftIndex = 0
        rightIndex = 0
    # start
        while leftIndex < len(left) and rightIndex < len(right):
            if left[leftIndex] <= right[rightIndex]:
                merged.append(left[leftIndex])
                leftIndex = leftIndex + 1
            else:
                merged.append(right[rightIndex])
                rightIndex = rightIndex + 1
        while leftIndex < len(left) or rightIndex < len(right): #distractor
    # end
        # Copy what is left of left
    # start
        while leftIndex < len(left):
            merged.append(left[leftIndex])
            leftIndex = leftIndex + 1
    # end
        # Copy what is left of right
        while rightIndex < len(right):
            merged.append(right[rightIndex])
            rightIndex = rightIndex + 1
        return (merged)
    print(merge([2, 5, 8], [1, 3, 9, 10]))
    print(merge([1, 4, 6, 7], [2, 3]))
    """, indent="student")


build(OUT, "Parsons GCSE 2", "parsons-gcse-2")

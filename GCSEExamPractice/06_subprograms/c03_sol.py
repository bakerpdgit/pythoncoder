# GLOBAL VARIABLES

textChoice = ""
numChoice = 0

# SUBPROGRAMS

def getNonEmptyString():
    # local variables
    msg = ""

    # keep asking until something is entered
    while msg == "":
        msg = input("Enter text: ")
    return msg

def getPositiveInteger():
    # local variables
    numEntry = ""
    valid = False

    # keep asking until a whole number above zero is entered
    while valid == False:
        numEntry = input("Enter a positive whole number: ")
        if numEntry.isdigit() and int(numEntry) > 0:
            valid = True
    return int(numEntry)

# MAIN PROGRAM

textChoice = getNonEmptyString()
numChoice = getPositiveInteger()

print("The string {} multiplied by {} gives {}".format(textChoice, numChoice, textChoice * numChoice))

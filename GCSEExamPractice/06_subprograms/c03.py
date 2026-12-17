# GLOBAL VARIABLES

textChoice = ""
numChoice = 0

# SUBPROGRAMS

def getNonEmptyString():
    # local variables
    msg = ""

    # ==> rearrange the following lines - use Alt and the up/down arrows to move a line
        msg = input("Enter text: ")
    return msg
    while msg == "":
    # end rearrange section

def getPositiveInteger():
    # local variables
    numEntry = ""
    valid = False

    # ==> rearrange the following lines and complete the gaps
            valid = True
    return int(___)
        if numEntry.isd_____() and int(___) > 0:
    while valid == False:
        numEntry = input("Enter a positive whole number: ")
    # end rearrange section

# MAIN PROGRAM

# ==> add two suitable function calls and store the results in appropriate global variables


print("The string {} multiplied by {} gives {}".format(textChoice, numChoice, textChoice * numChoice))

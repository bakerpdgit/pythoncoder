# CONSTANTS

VALID_MESSAGE = "CODE VALID"
INVALID_MESSAGE = "CODE INVALID"

# GLOBAL VARIABLES

code = ""
valid = False

# MAIN PROGRAM

# receive input
code = input("Enter the employee code to validate: ")

# the code must be LL000L: six characters, letters at 0, 1 and 5, digits at 2, 3 and 4
if len(code) == 6:
    if code[0:2].isalpha() and code[0:2].isupper() and code[2:5].isdigit():
        if code[5].isalpha() and code[5].isupper():
            valid = True

# output
if valid == True:
    print(VALID_MESSAGE)
else:
    print(INVALID_MESSAGE)

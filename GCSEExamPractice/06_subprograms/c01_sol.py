# GLOBAL VARIABLES

firstname = ""
surname = ""

# SUBPROGRAMS

def outputEmployeeCode(pFirstname, pSurname):
    # local vars
    code = ""

    # three letters of the surname, then two of the firstname, in capitals
    code = pSurname[0:3] + pFirstname[0:2]
    code = code.upper()

    # output
    print("The new employee code is {}".format(code))

# MAIN PROGRAM

# input the firstname and surname
firstname = input("Enter the employee's firstname: ")
surname = input("Enter the employee's surname: ")

outputEmployeeCode(firstname, surname)

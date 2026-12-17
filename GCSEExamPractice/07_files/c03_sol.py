# CONSTANTS

FILENAME = "fibonacci.txt"

# GLOBAL VARIABLES

sequence = [0, 1]
numOfTerms = 0

# SUBPROGRAMS

def fillSequence(lst, n):
    nextTerm = 0
    while len(lst) < n:
        # the next term is the sum of the last two
        nextTerm = lst[len(lst) - 1] + lst[len(lst) - 2]
        lst.append(nextTerm)

def writeFile(lstOfNumbers, filename):
    prefix = ""
    nextLine = ""
    myFile = open(filename, "w")
    for num in lstOfNumbers:
        nextLine = "{}{}".format(prefix, num)
        myFile.write(nextLine)
        prefix = "\n"
    myFile.close()

# MAIN PROGRAM

# input a positive integer greater than 2
numOfTerms = int(input("Enter a positive integer larger than 2: "))
fillSequence(sequence, numOfTerms)
writeFile(sequence, FILENAME)

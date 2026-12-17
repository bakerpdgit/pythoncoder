# CONSTANTS

FILENAME1 = "data.txt"
FILENAME2 = "data2.txt"

# GLOBAL VARIABLES

myFile = None
lastLine = ""
parts = []
second = 0
linesWanted = 0
prefix = ""

# MAIN PROGRAM

# the last line of the original file is where the pattern carries on from
myFile = open(FILENAME1, "r")
for line in myFile:
    if line.strip() != "":
        lastLine = line.strip()
myFile.close()

parts = lastLine.split(",")
second = int(parts[1])

linesWanted = int(input("How many more lines? "))

# each new line starts with the last line's second number
myFile = open(FILENAME2, "w")
for count in range(linesWanted):
    myFile.write("{}{},{}".format(prefix, second, second + 1))
    second = second + 1
    prefix = "\n"
myFile.close()

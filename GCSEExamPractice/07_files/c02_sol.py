# CONSTANTS
FILENAME = "numbers.txt"

# GLOBAL VARIABLES
myFile = None
totalOfSmallest = 0
parts = []
first = 0
second = 0

# MAIN PROGRAM

# open the file in read mode
myFile = open(FILENAME, "r")

# add the smaller number of each line to the total
for line in myFile:
    parts = line.strip().split(",")
    first = int(parts[0])
    second = int(parts[1])
    if first < second:
        totalOfSmallest = totalOfSmallest + first
    else:
        totalOfSmallest = totalOfSmallest + second

# close the file
myFile.close()

# output the result
print("The resulting total is {}".format(totalOfSmallest))

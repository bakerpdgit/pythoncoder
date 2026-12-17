# CONSTANTS
FILENAME = "digits.txt"

# GLOBAL VARIABLES
total = 0
myFile = None

# MAIN PROGRAM

# first find the total of the existing numbers using read mode
myFile = open(FILENAME, "r")

for line in myFile:
    line = line.strip()
    total = total + int(line)

# close the file to re-open it in append mode
myFile.close()

# now open the file in append mode to add on the total on a new line
myFile = open(FILENAME, "a")

myFile.write("\n" + str(total))

# close the file
myFile.close()

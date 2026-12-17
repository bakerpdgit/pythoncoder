# CONSTANTS
FILENAME = "names.txt"

# GLOBAL VARIABLES
myFile = None
letter = ""

# MAIN PROGRAM

# request letter input from the user
letter = input("Enter a single letter to match the start of the name: ")

# open the file in read mode
myFile = open(FILENAME, "r")

# output each name starting with that letter, whatever its case
for line in myFile:
    line = line.strip()
    if line[0].upper() == letter.upper():
        print(line)

# close the file
myFile.close()

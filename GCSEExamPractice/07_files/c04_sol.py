# CONSTANTS

FILENAME = "people.txt"

# GLOBAL VARIABLES

records = [["Leonardo", 27], ["Francesco", 23], ["Alessandro", 31], ["Lorenzo", 33], ["Mattia", 28], ["Thomas", 26], ["Gabriele", 25], ["Andrea", 32]]

myFile = None
prefix = ""

# MAIN PROGRAM

# open the file people.txt for writing
myFile = open(FILENAME, "w")

# one record per line, with a new line before every record but the first
for record in records:
    myFile.write("{}{},{}".format(prefix, record[0], record[1]))
    prefix = "\n"

# close the file
myFile.close()

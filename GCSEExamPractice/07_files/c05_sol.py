# CONSTANTS

FILENAME = "data.txt"

# GLOBAL VARIABLES
oldLines = []
newLines = []

# SUBPROGRAMS

def getLinesAsList(filename):
    myFile = open(filename, "r")
    result = myFile.readlines()
    myFile.close()
    return result

def writeLinesAsList(filename, lst):
    myFile = open(filename, "w")
    myFile.writelines(lst)
    myFile.close()

# MAIN PROGRAM

oldLines = getLinesAsList(FILENAME)

# just the first and last lines
newLines.append(oldLines[0])
newLines.append(oldLines[len(oldLines) - 1])

writeLinesAsList(FILENAME, newLines)

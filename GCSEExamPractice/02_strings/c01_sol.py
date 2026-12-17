# LIBRARY IMPORTS
import math

# GLOBAL VARIABLES

line = ""
total = 0.0
roundedTotal = 0
parts = []

# MAIN PROGRAM

# receive input
line = input("Enter three decimals, separated by commas: ")

# split the line at the commas and add up the three numbers
parts = line.split(",")
for part in parts:
    total = total + float(part)

# round down (int would round a negative total up)
roundedTotal = math.floor(total)

print("The resulting total, rounded down, is {}".format(roundedTotal))

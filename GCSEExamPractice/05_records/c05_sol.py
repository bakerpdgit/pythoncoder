# GLOBAL VARIABLES

records = []

letterCode = ord("A")
counter = 13

# MAIN PROGRAM

# one record per pass: a letter two on from the last, a number one less
while counter > 0:
    records.append([chr(letterCode), counter])
    letterCode = letterCode + 2
    counter = counter - 1

# output
print(records)

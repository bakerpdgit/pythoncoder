# GLOBAL VARIABLES

# FIELDS ARE FIRSTNAME AND AGE
peopleRecords = [["Amaan", 23], ["Benjamin", 21], ["Felix", 23], ["Henrietta", 22], ["Marie", 21], ["Peter", 23], ["Ravi", 22], ["Sandrine", 22], ["Trevor", 21], ["William", 22]]

totalAges = 0
index = 0
foundPerson = False
searchName = ""

# MAIN PROGRAM

# input the name to search for
searchName = input("Enter a name to search for: ")

# total the ages up to and including the named person's
while foundPerson == False and index < len(peopleRecords):
    totalAges = totalAges + peopleRecords[index][1]
    if peopleRecords[index][0] == searchName:
        foundPerson = True
    index = index + 1

# output
print("The total of the required ages is {}".format(totalAges))

# GLOBAL VARIABLES

# FIELDS ARE FIRSTNAME AND AGE
peopleRecords = [["Amaan", 23], ["Benjamin", 21], ["Felix", 23], ["Henrietta", 22], ["Marie", 21], ["Peter", 23], ["Ravi", 22], ["Sandrine", 22], ["Trevor", 21], ["William", 22]]

ageToDelete = 0
index = 0
record = []

# MAIN PROGRAM

# input the age to search for - assume an integer provided
ageToDelete = int(input("Enter an age to delete: "))

while index < len(peopleRecords):
    record = peopleRecords[index]
    # after a deletion the next record has moved into this index
    if record[1] == ageToDelete:
        del peopleRecords[index]
    else:
        index = index + 1

# output
print(peopleRecords)

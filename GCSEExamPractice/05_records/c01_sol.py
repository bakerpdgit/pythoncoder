# GLOBAL VARIABLES

# FIELDS ARE FIRSTNAME AND AGE
peopleRecords = [["Amaan", 23], ["Benjamin", 21], ["Felix", 23], ["Henrietta", 22], ["Marie", 21], ["Peter", 23], ["Ravi", 22], ["Sandrine", 22], ["Trevor", 21], ["William", 22]]

foundMatch = False
searchAge = 0

# MAIN PROGRAM

# input the age to search for - assume an integer provided
searchAge = int(input("Enter an age to search for: "))

# print the name of everyone who is that age
for record in peopleRecords:
    if record[1] == searchAge:
        print(record[0])
        foundMatch = True

# output
if foundMatch == False:
    print("NO MATCHES")

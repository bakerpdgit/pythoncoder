# GLOBAL VARIABLES

names = ["Amaan", "Benjamin", "Felix", "Henrietta", "Marie", "Peter", "Ravi", "Sandrine", "Trevor", "William"]
firstname = ""
index = 0

# MAIN PROGRAM

# input the new firstname
firstname = input("Enter firstname to insert in the list: ")

# move past every name that comes before the new one
while index < len(names) and names[index] < firstname:
    index = index + 1

# insert the item into the list at the required place
names.insert(index, firstname)

# output the resulting list
print(names)

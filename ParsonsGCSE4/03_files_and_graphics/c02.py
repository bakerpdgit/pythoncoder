# Finding a name
# Read the names
file = open("names.txt", "r")
lines = file.readlines()
file.close()
names = []
# start
for line in lines:
    names.append(line.strip())
    names.append(line) #distractor
# end
# Binary search
target = input("Name to find: ")
low = 0
high = len(names) - 1
found = False
# start
while low <= high and not found:
    middle = (low + high) // 2
    middle = low + high // 2 #distractor
# end
    print("Checking " + names[middle])
# start
    if names[middle] == target:
        found = True
    elif names[middle] < target:
        low = middle + 1
    else:
        high = middle - 1
        low = middle - 1 #distractor
# end
if found:
    print(target + " is name " + str(middle + 1) + " of " + str(len(names)))
else:
    print(target + " is not in the file")

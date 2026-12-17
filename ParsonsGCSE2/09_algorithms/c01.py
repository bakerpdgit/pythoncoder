names = ["Ali", "Bea", "Cal", "Dee", "Eve"]
target = input("Who are you looking for? ")
found = False
index = 0
# start
while index < len(names) and not found:
    if names[index] == target:
        found = True
    else:
        index = index + 1
while index < len(names) and found: #distractor
# end
# start
if found:
    print(target + " is at position " + str(index))
else:
    print(target + " is not in the list")
# end

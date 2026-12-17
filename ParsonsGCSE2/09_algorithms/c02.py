names = ["Ali", "Bea", "Cal", "Dee", "Eve", "Fay", "Gus"]
target = input("Name to find: ")
low = 0
high = len(names) - 1
found = False
# start
while low <= high and not found:
    middle = (low + high) // 2
    if names[middle] == target:
        found = True
    elif names[middle] < target:
        low = middle + 1
    else:
        high = middle - 1
while low < high and not found: #distractor
        low = middle #distractor
# end
if found:
    print(target + " found at position " + str(middle))
else:
    print(target + " is not in the list")

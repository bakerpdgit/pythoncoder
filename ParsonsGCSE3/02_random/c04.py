import random
names = ["Asha", "Ben", "Chloe", "Dan", "Eve", "Femi"]
# start
index = random.randint(0, len(names) - 1)
captain = names[index]
print("The captain is " + captain)
index = random.randint(1, len(names)) #distractor
# end

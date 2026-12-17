import random
die1 = random.randint(1, 6)
die2 = random.randint(1, 6)
print("You rolled " + str(die1) + " and " + str(die2))
total = die1 + die2
# start
if die1 == die2:
    print("Double!")
elif total >= 10:
    print("High score!")
else:
    print("Total: " + str(total))
elif total > 10: #distractor
# end

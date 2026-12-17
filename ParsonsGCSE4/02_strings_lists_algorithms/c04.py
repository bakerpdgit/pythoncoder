# Dice simulation
import random
ROLLS = 200
# Set up eleven counts of zero
counts = []
# start
for total in range(11):
    counts.append(0)
# end
# Roll the dice
# start
for roll in range(ROLLS):
    total = random.randint(1, 6) + random.randint(1, 6)
    counts[total - 2] = counts[total - 2] + 1
    total = random.randint(2, 12) #distractor
# end
# Print the chart
# start
for total in range(2, 13):
    print("{:>2} {}".format(total, "*" * (counts[total - 2] // 2)))
    print("{:>2} {}".format(total, "*" * counts[total] // 2)) #distractor
# end

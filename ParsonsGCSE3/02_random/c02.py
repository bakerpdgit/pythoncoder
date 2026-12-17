import random
heads = 0
# start
for toss in range(10):
    if random.random() < 0.5:
        result = "Heads"
    else:
        result = "Tails"
    if result == "Heads":
        heads = heads + 1
    print(result + ", heads so far: " + str(heads))
if random.random() > 1: #distractor
# end
